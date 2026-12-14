// Radar Light - luz de tablero por Bluetooth (ESP32-C3 SuperMini)  v0.3 (placa PRO v2: 4 LEDs + parlantito)
// v0.3: pitido CONTINUO mientras está en rojo (la app lo activa con flags bit1; se puede apagar desde Ajustes).
//
// La app Radar Light (en iPhone abierta con Bluefy) se conecta por Bluetooth y le
// manda el estado; la luz lo muestra:
//   sin conexión  -> destello azul tenue cada 2 s ("buscando la app")
//   conectada     -> apagada (sin radar)
//   VERDE         -> radar a menos de 500 m
//   NARANJA       -> radar a menos de 150 m  (1 pitido al entrar)
//   ROJO          -> velocidad alta (parpadea, 3 pitidos al entrar y después 1 pitido por segundo mientras siga en rojo)
// Si la app deja de mandar datos 20 s (celular bloqueado, app cerrada) vuelve a azul.
//
// Botón: 1 toque = radar fijo · 2 toques = móvil/control · mantener 1 s = "no es mi sentido"
//
// Conexiones: LEDs DIN -> pin 5 · Botón -> pin 4 y GND · Parlante: pin 3 maneja el transistor Q1 (placa PRO v2)
// Librería: Adafruit NeoPixel. Placa: ESP32C3 Dev Module (paquete esp32 de Espressif 3.x)

#include <Adafruit_NeoPixel.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ---- Pines y ajustes ----
const int PIN_LED = 5, PIN_BOTON = 4, PIN_BUZZER = 3, CANT_LEDS = 4;   // placa PRO: 4 LEDs en fila (con la placa vieja de 1 LED poné 1)
const int VOLUMEN = 60;                     // 0 (mudo) a 128 (máximo)
const unsigned long SIN_DATOS_MS = 20000;   // sin mensajes de la app -> modo "buscando"

// ---- Bluetooth: mismos identificadores que usa la app ----
#define NOMBRE_BLE      "RadarLight"
#define SERVICIO_UUID   "7a6b0001-5f2c-4d8e-9b1a-52adf0c0ffee"
#define ESTADO_UUID     "7a6b0002-5f2c-4d8e-9b1a-52adf0c0ffee"  // app -> luz: [estado, brillo, flags]
#define BOTON_UUID      "7a6b0003-5f2c-4d8e-9b1a-52adf0c0ffee"  // luz -> app: 1, 2 o 3 (notificación)

enum Estado : uint8_t { APAGADO = 0, VERDE = 1, NARANJA = 2, ROJO = 3 };

Adafruit_NeoPixel led(CANT_LEDS, PIN_LED, NEO_GRB + NEO_KHZ800);
BLEServer *servidor;
BLECharacteristic *carBoton;

volatile bool conectado = false;
volatile uint8_t estado = APAGADO, brillo = 160, flags = 0;   // flags bit0 = silencio, bit1 = pitido continuo en rojo
const unsigned long PITIDO_ROJO_MS = 900;   // cada cuánto pita mientras está en rojo
unsigned long ultimoPitidoRojo = 0;
volatile bool hayNuevoEstado = false;
volatile unsigned long ultimoMensaje = 0;
uint8_t estadoMostrado = 255;

// ---------- Salidas ----------
void color(uint8_t r, uint8_t g, uint8_t b) {
  for (int i = 0; i < CANT_LEDS; i++) led.setPixelColor(i, led.Color(r, g, b));
  led.show();
}
// Notas para el parlantito (frecuencia en Hz)
const int DO6 = 1047, MI6 = 1319, SOL6 = 1568, LA6 = 1760, RE7 = 2349, MI7 = 2637;
void nota(int f, int ms) {
  ledcWriteTone(PIN_BUZZER, f);
  ledcWrite(PIN_BUZZER, VOLUMEN);
  delay(ms);
  ledcWrite(PIN_BUZZER, 0);
}
void pitido(int ms) {
  if (flags & 1) return;
  nota(LA6, ms);
}
void sonidoConectado() { if (flags & 1) return; nota(MI6, 70); nota(LA6, 110); }
void sonidoNaranja()   { if (flags & 1) return; nota(LA6, 90); delay(20); nota(RE7, 140); }     // "tirín"
void sonidoRojo()      { if (flags & 1) return; for (int i = 0; i < 3; i++) { nota(MI7, 90); delay(60); } }
void sonidoInicio()    { nota(DO6, 80); nota(MI6, 80); nota(SOL6, 140); }

// ---------- Bluetooth ----------
class Servidor : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { conectado = true; ultimoMensaje = millis(); }
  void onDisconnect(BLEServer *s) {
    conectado = false;
    BLEDevice::startAdvertising();          // volver a quedar visible para la app
  }
};
class EscrituraEstado : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) {
    size_t n = c->getLength();
    uint8_t *d = c->getData();
    if (n >= 1 && d[0] <= ROJO) estado = d[0];
    if (n >= 2) brillo = d[1];
    if (n >= 3) flags = d[2];
    ultimoMensaje = millis();
    hayNuevoEstado = true;
  }
};

void enviarBoton(uint8_t v) {
  if (!conectado) return;
  carBoton->setValue(&v, 1);
  carBoton->notify();
}

void iniciarBLE() {
  BLEDevice::init(NOMBRE_BLE);
  servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Servidor());
  BLEService *serv = servidor->createService(SERVICIO_UUID);

  BLECharacteristic *carEstado = serv->createCharacteristic(
      ESTADO_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  carEstado->setCallbacks(new EscrituraEstado());

  carBoton = serv->createCharacteristic(
      BOTON_UUID, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
#if defined(CONFIG_BLUEDROID_ENABLED)
  carBoton->addDescriptor(new BLE2902());   // con NimBLE este descriptor se crea solo
#endif
  uint8_t cero = 0; carBoton->setValue(&cero, 1);

  serv->start();
  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICIO_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();
}

// ---------- Botón: 1 toque, 2 toques o mantenido ----------
unsigned long tApretado = 0, tSoltado = 0;
bool apretado = false, largo = false;
int toques = 0;

void leerBoton() {
  bool ahora = digitalRead(PIN_BOTON) == LOW;
  unsigned long t = millis();
  if (ahora && !apretado && t - tSoltado > 30) { apretado = true; largo = false; tApretado = t; }
  if (ahora && apretado && !largo && t - tApretado > 1000) {
    largo = true; toques = 0;
    enviarBoton(3);
    color(255, 255, 255); pitido(300); estadoMostrado = 255;      // blanco = "no es mi sentido"
  }
  if (!ahora && apretado && t - tApretado > 30) { apretado = false; tSoltado = t; if (!largo) toques++; }
  if (!apretado && toques > 0 && t - tSoltado > 450) {
    if (toques == 1) { enviarBoton(1); color(0, 0, 255); pitido(80); }
    else { enviarBoton(2); color(160, 0, 255); pitido(80); delay(100); pitido(80); }
    toques = 0;
    delay(600);
    estadoMostrado = 255;                                         // redibujar el estado
  }
}

// ---------- Mostrar el estado ----------
void mostrar() {
  unsigned long t = millis();
  bool sinDatos = !conectado || (t - ultimoMensaje > SIN_DATOS_MS);

  if (sinDatos) {                       // destello azul corto cada 2 s
    led.setBrightness(40);
    bool on = (t % 2000) < 120;
    if (on) color(0, 60, 255); else color(0, 0, 0);
    estadoMostrado = 254;
    return;
  }
  led.setBrightness(brillo);
  uint8_t e = estado;
  if (e != estadoMostrado || hayNuevoEstado) {
    hayNuevoEstado = false;
    if (estadoMostrado == 254) { color(0, 255, 0); sonidoConectado(); delay(100); }   // recién conectado
    if (e != estadoMostrado) {
      if (e == NARANJA) sonidoNaranja();
      if (e == ROJO) { sonidoRojo(); ultimoPitidoRojo = millis(); }
    }
    estadoMostrado = e;
  }
  switch (e) {
    case VERDE:   color(0, 255, 0); break;
    case NARANJA: color(255, 110, 0); break;
    case ROJO:
      if ((t % 500) < 300) color(255, 0, 0); else color(40, 0, 0);
      // Pitido continuo: mientras siga en rojo, un pitido cada PITIDO_ROJO_MS (salvo silencio)
      if ((flags & 2) && !(flags & 1) && millis() - ultimoPitidoRojo > PITIDO_ROJO_MS) {
        nota(MI7, 120);
        ultimoPitidoRojo = millis();
      }
      break;
    default:      color(0, 0, 0);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BOTON, INPUT_PULLUP);
  ledcAttach(PIN_BUZZER, 2000, 8);      // PWM para el parlantito (paquete esp32 3.x)
  ledcWrite(PIN_BUZZER, 0);
  led.begin();
  led.setBrightness(60);
  color(0, 255, 0); delay(150); color(255, 110, 0); delay(150); color(255, 0, 0); delay(150); color(0, 0, 0);
  sonidoInicio();
  iniciarBLE();
  Serial.println("Radar Light BLE listo: esperando la app");
}

void loop() {
  leerBoton();
  mostrar();
  delay(10);
}
