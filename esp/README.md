# ESP del galpón (esp1)

Firmware del ESP32 que mide temperatura en la Zona A y la Zona B del galpón y la envía por MQTT al servidor. Está hecho con ESPHome. Este código se edita y se compila **solo en el Mac**; el VPS solo guarda el `.bin` ya compilado.

## Qué hace cada archivo

| Archivo                | Para qué sirve                                                                           | ¿Se sube a git?               |
| ---------------------- | ---------------------------------------------------------------------------------------- | ----------------------------- |
| `esp1.yaml`            | Toda la configuración del ESP: WiFi, MQTT, sensores, LEDs, OTA. Aquí se edita el código. | Sí                            |
| `secrets.yaml`         | Claves reales (WiFi, MQTT, OTA, token del firmware, clave API, hotspot).                 | **No** (está en `.gitignore`) |
| `secrets.example.yaml` | Plantilla vacía de `secrets.yaml`, para saber qué claves hay que crear.                  | Sí                            |
| `.esphome/`            | Carpeta de compilación que genera ESPHome.                                               | No                            |

## Conexiones físicas (pines)

| Pin    | Qué es                               |
| ------ | ------------------------------------ |
| GPIO4  | Sonda DS18B20 de la Zona A (1-Wire)  |
| GPIO16 | Sonda DS18B20 de la Zona B (1-Wire)  |
| GPIO18 | LED verde (conectado y todo ok)      |
| GPIO19 | LED rojo (titila si no hay conexión) |

Cada bus de sondas necesita una resistencia de 4.7 kΩ entre el pin de datos y 3V3. Después de conectar una sonda hay que reiniciar el ESP, porque el bus se escanea solo al arrancar.

## Primera vez en un computador nuevo

1. Instalar ESPHome (`pip install esphome`) y clonar el repo.
2. Dentro de `esp/`, copiar la plantilla: `cp secrets.example.yaml secrets.yaml`.
3. Llenar todos los valores de `secrets.yaml`.
   - `api_key`: `openssl rand -base64 32`
   - `ap_password`: `openssl rand -base64 12 | tr -d '/+='`
   - `mqtt_password`: la del usuario `esp1` en Mosquitto.
   - `firmware_url` y `firmware_md5_url`: `https://iot.jotavix.com/firmware/<FIRMWARE_TOKEN>/esp1.ota.bin` y la misma terminada en `.md5`. El token está en el `.env` del VPS.
   - `isrg_root`: certificado raíz de Let's Encrypt (`https://letsencrypt.org/certs/isrgrootx1.pem`), indentado dos espacios bajo `isrg_root: |`.

## Comandos (siempre desde la carpeta `esp/`)

```bash
esphome config esp1.yaml     # valida el YAML
esphome compile esp1.yaml    # solo compila
esphome run esp1.yaml        # compila y sube al ESP (elige "por red/OTA" o por USB)
esphome logs esp1.yaml       # ver logs en vivo
```

También se puede usar el dashboard con `esphome dashboard .` (abre `localhost:6052`).

## Instalar por WiFi local (en la red del galpón)

Con el Mac en la misma red que el ESP: `esphome run esp1.yaml` y elegir la opción de red. Se usa cuando el cambio afecta el WiFi, el MQTT o la clave OTA, porque esos cambios no se pueden aplicar a distancia con seguridad.

## Actualizar a distancia (desde cualquier lugar)

1. Edita `esp1.yaml` y **sube el número de versión** en `esphome: project: version:` (por ejemplo de `1.0.0` a `1.0.1`).
2. Compila y copia el binario:
   ```bash
   esphome compile esp1.yaml
   cp "$(find .esphome/build/esp1 -name '*.ota.bin' | head -1)" /tmp/esp1.ota.bin
   ```
3. Súbelo al VPS:
   ```bash
   scp /tmp/esp1.ota.bin joseph@mqtt.jotavix.com:~/galpon-api/firmware/
   ```
4. En el VPS, manda la orden de actualizar (pide la clave del usuario `backend` sin mostrarla):
   ```bash
   read -rs -p "Clave backend: " MQPW; echo
   docker run --rm --network host -v /etc/ssl/certs:/etc/ssl/certs:ro eclipse-mosquitto:2 \
     mosquitto_pub -h mqtt.jotavix.com -p 8883 --cafile /etc/ssl/certs/ca-certificates.crt \
     -u backend -P "$MQPW" -t galpon/esp1/cmd/update -m go
   unset MQPW
   ```
5. Comprueba que subió la versión nueva escuchando `galpon/esp1/#` (el valor aparece en `galpon/esp1/sensor/version_firmware/state`).

Reglas importantes:

- **Nunca** publiques la orden `cmd/update` con `retain`: se repetiría en cada reinicio.
- Si la descarga falla, el ESP conserva el firmware anterior.
- Un firmware que rompa el WiFi o el MQTT no se puede recuperar a distancia. Prueba antes con un ESP de repuesto.

## Temas MQTT

| Tema                                          | Contenido                                    |
| --------------------------------------------- | -------------------------------------------- |
| `galpon/esp1/status`                          | `online` / `offline`                         |
| `galpon/esp1/sensor/temperatura_zona_a/state` | Temperatura de la Zona A (°C)                |
| `galpon/esp1/sensor/temperatura_zona_b/state` | Temperatura de la Zona B (°C)                |
| `galpon/esp1/sensor/version_firmware/state`   | Versión del firmware instalado               |
| `galpon/esp1/cmd/update`                      | Orden de actualizar el firmware (sin retain) |

## Seguridad

- `secrets.yaml` y el archivo `.ota.bin` contienen claves: no los compartas ni los subas a git.
- El broker está abierto a internet: usa claves largas y distintas para MQTT y OTA.
- Hotspot de emergencia: si el ESP pierde el WiFi, crea la red `ESP1 Fallback Hotspot` (clave `ap_password`).
