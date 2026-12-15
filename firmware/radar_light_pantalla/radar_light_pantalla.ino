// Radar Light - luz de tablero CON PANTALLA (ESP32-C3 SuperMini + TFT 1.8" ST7735 128x160)   v0.5
//
// Hace todo lo de la luz v0.3 (LED, botón, pitidos, Bluetooth con la app) y además muestra en la pantalla:
//   sin conexión  -> pantalla negra con "Esperando la app" en azul (y el LED con destello azul)
//   conectada     -> pantalla negra; cada 20 s aparecen los dos ojos para avisar que está prendida
//   VERDE/NARANJA -> barra de color arriba, distancia al radar, tipo de radar, límite y tu velocidad
//   ROJO          -> todo lo anterior y el fondo parpadea en rojo, pitido continuo (si está activado en la app)
// v0.5: 6 estilos de ojos (se eligen en la app: Ajustes > Pantalla > Animación de espera), el intervalo
//       también viene de la app, "Ver animación" y "Simular radar" de la app se ven en la pantallita.
// Necesita la app Radar Light 1.2 o más nueva. Con la 1.1 anda con los ojos de siempre; con la 1.0 solo
// se ven los colores (no manda distancia, límite ni velocidad).
//
// Botón: 1 toque = radar fijo · 2 toques = móvil/control · mantener 1 s = "no es mi sentido"
//
// ---- CONEXIONES ----
//   LED WS2812:  5V -> 5V · GND -> G · DIN -> 5
//   Botón:       una pata -> 4 · la otra -> G
//   Buzzer:      + -> 3 · - -> G
//   Pantalla:    VCC -> 3.3 · GND -> G · CS -> 10 · RESET -> 1 · A0/DC -> 0 · SDA -> 7 · SCK -> 6 · LED -> 3.3
//
// ---- LIBRERÍAS (Arduino IDE: Herramientas > Administrar bibliotecas) ----
//   "Adafruit NeoPixel" · "Adafruit ST7735 and ST7789 Library" (cuando pregunta, elegí "Instalar todo": trae Adafruit GFX y BusIO)
// Placa: "ESP32C3 Dev Module" (paquete esp32 de Espressif 3.x) · USB CDC On Boot: Enabled

#include <Adafruit_NeoPixel.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <SPI.h>
#include <Fonts/FreeSansBold18pt7b.h>
#include <Fonts/FreeSansBold12pt7b.h>
#include <Fonts/FreeSansBold9pt7b.h>
#include <Fonts/FreeSans9pt7b.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

#define VERSION "0.5"

// ---- Pines y ajustes ----
const int PIN_LED = 5, PIN_BOTON = 4, PIN_BUZZER = 3, CANT_LEDS = 1;   // protoboard: 1 LED (placa PRO: poné 4)
const int TFT_SCK = 6, TFT_MOSI = 7, TFT_CS = 10, TFT_DC = 0, TFT_RST = 1;
const int VOLUMEN = 60;                     // 0 (mudo) a 128 (máximo)
const unsigned long SIN_DATOS_MS = 20000;   // sin mensajes de la app -> modo "buscando"
unsigned long ojosCadaMs = 20000;           // cada cuánto aparecen los ojos cuando no hay radar (lo cambia la app)

// Si los colores salen cambiados (el rojo se ve azul) o queda una franja con puntitos en un borde,
// probá cambiar INITR_BLACKTAB por INITR_GREENTAB o INITR_REDTAB.
#define TIPO_PANTALLA INITR_BLACKTAB
// Si la imagen sale dada vuelta, cambiá 1 por 3.
#define ROTACION 1

// ---- Bluetooth: mismos identificadores que usa la app ----
#define NOMBRE_BLE      "RadarLight"
#define SERVICIO_UUID   "7a6b0001-5f2c-4d8e-9b1a-52adf0c0ffee"
#define ESTADO_UUID     "7a6b0002-5f2c-4d8e-9b1a-52adf0c0ffee"  // app -> luz: [estado, brillo, flags, dist lo, dist hi, límite, velocidad, info]
#define BOTON_UUID      "7a6b0003-5f2c-4d8e-9b1a-52adf0c0ffee"  // luz -> app: 1, 2 o 3 (notificación)

const uint8_t CANT_ESTILOS = 6;
enum Estado : uint8_t { APAGADO = 0, VERDE = 1, NARANJA = 2, ROJO = 3 };
const uint16_t SIN_DIST = 0xFFFF;
const uint8_t SIN_LIMITE = 0, SIN_VELOCIDAD = 255;
const uint8_t INFO_MOVIL = 1, INFO_SIN_SENTIDO = 2, INFO_GPS = 4;

Adafruit_NeoPixel led(CANT_LEDS, PIN_LED, NEO_GRB + NEO_KHZ800);
Adafruit_ST7735 tft(&SPI, TFT_CS, TFT_DC, TFT_RST);
GFXcanvas16 lienzo(160, 128);   // se dibuja acá y después se manda entero: así la pantalla no parpadea
BLEServer *servidor;
BLECharacteristic *carBoton;

volatile bool conectado = false;
volatile uint8_t estado = APAGADO, brillo = 160, flags = 0;   // flags bit0 = silencio, bit1 = pitido continuo en rojo
volatile uint16_t distancia = SIN_DIST;
volatile uint8_t limite = SIN_LIMITE, velocidad = SIN_VELOCIDAD, info = 0;
volatile uint8_t estiloOjos = 0;            // 0 dos ojos, 1 ojo verde, 2 curiosos, 3 dormilón, 4 felices, 5 robot
volatile uint8_t pedidoOjos = 0;            // la app lo cambia para "mostrá los ojos ya"
volatile bool verOjosYa = false;
volatile bool hayNuevoEstado = false;
volatile unsigned long ultimoMensaje = 0;
const unsigned long PITIDO_ROJO_MS = 900;   // cada cuánto pita mientras está en rojo
unsigned long ultimoPitidoRojo = 0;
uint8_t estadoMostrado = 255;

// Aviso del botón en pantalla
uint8_t avisoBoton = 0;          // 1 fijo, 2 móvil, 3 no es mi sentido
unsigned long avisoHasta = 0;

// ---------- LED ----------
void color(uint8_t r, uint8_t g, uint8_t b) {
  for (int i = 0; i < CANT_LEDS; i++) led.setPixelColor(i, led.Color(r, g, b));
  led.show();
}

// ---------- Sonido ----------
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
    if (n >= 8) {                           // app 1.1+: datos para la pantalla
      distancia = d[3] | (d[4] << 8);
      limite = d[5];
      velocidad = d[6];
      info = d[7];
      if (n >= 11) {                        // app 1.2+: estilo de ojos, cada cuántos segundos, "ver ahora"
        if (d[8] < CANT_ESTILOS) estiloOjos = d[8];
        if (d[9] >= 5) ojosCadaMs = d[9] * 1000UL;
        if (d[10] != pedidoOjos) { pedidoOjos = d[10]; verOjosYa = true; }
      }
    } else {                                // app vieja: solo colores
      distancia = SIN_DIST; limite = SIN_LIMITE; velocidad = SIN_VELOCIDAD; info = 0;
    }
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

void avisar(uint8_t tipo) { avisoBoton = tipo; avisoHasta = millis() + 1500; }

void leerBoton() {
  bool ahora = digitalRead(PIN_BOTON) == LOW;
  unsigned long t = millis();
  if (ahora && !apretado && t - tSoltado > 30) { apretado = true; largo = false; tApretado = t; }
  if (ahora && apretado && !largo && t - tApretado > 1000) {
    largo = true; toques = 0;
    enviarBoton(3); avisar(3);
    color(255, 255, 255); pitido(300);                            // blanco = "no es mi sentido"
  }
  if (!ahora && apretado && t - tApretado > 30) { apretado = false; tSoltado = t; if (!largo) toques++; }
  if (!apretado && toques > 0 && t - tSoltado > 450) {
    if (toques == 1) { enviarBoton(1); avisar(1); color(0, 0, 255); pitido(80); }
    else { enviarBoton(2); avisar(2); color(160, 0, 255); pitido(80); delay(100); pitido(80); }
    toques = 0;
  }
}

// ---------- Pantalla: ayudas de dibujo ----------
uint16_t rgb(uint8_t r, uint8_t g, uint8_t b) { return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3); }
const uint16_t NEGRO = 0x0000, BLANCO = 0xFFFF;
uint16_t colorEstado(uint8_t e) {
  if (e == VERDE) return rgb(48, 209, 88);
  if (e == NARANJA) return rgb(255, 159, 10);
  if (e == ROJO) return rgb(255, 59, 48);
  return NEGRO;
}

// Escribe un texto centrado en x, con la línea de base en y.
void textoCentrado(const char *s, int x, int y, const GFXfont *f, uint16_t c) {
  int16_t x1, y1; uint16_t w, h;
  lienzo.setFont(f); lienzo.setTextSize(1);
  lienzo.getTextBounds(s, 0, 0, &x1, &y1, &w, &h);
  lienzo.setTextColor(c);
  lienzo.setCursor(x - w / 2 - x1, y);
  lienzo.print(s);
}
int anchoTexto(const char *s, const GFXfont *f) {
  int16_t x1, y1; uint16_t w, h;
  lienzo.setFont(f); lienzo.setTextSize(1);
  lienzo.getTextBounds(s, 0, 0, &x1, &y1, &w, &h);
  return w + x1;
}

// Íconos chiquitos (centro en cx, cy)
void iconoCamara(int cx, int cy) {
  lienzo.fillCircle(cx, cy, 15, rgb(255, 59, 48));
  lienzo.fillCircle(cx, cy, 11, NEGRO);
  lienzo.fillRoundRect(cx - 8, cy - 5, 16, 11, 2, BLANCO);
  lienzo.fillRect(cx - 3, cy - 8, 6, 3, BLANCO);
  lienzo.fillCircle(cx, cy, 3, NEGRO);
}
void iconoMovil(int cx, int cy) {   // auto de policía con sirena
  lienzo.fillCircle(cx, cy, 15, rgb(255, 159, 10));
  lienzo.fillCircle(cx, cy, 11, NEGRO);
  lienzo.fillRoundRect(cx - 9, cy - 1, 18, 7, 2, BLANCO);
  lienzo.fillRoundRect(cx - 5, cy - 5, 10, 5, 1, BLANCO);
  lienzo.fillRect(cx - 4, cy - 9, 4, 3, rgb(255, 59, 48));
  lienzo.fillRect(cx, cy - 9, 4, 3, rgb(10, 132, 255));
}
void iconoBluetooth(int cx, int cy, uint16_t c) {
  lienzo.drawLine(cx, cy - 8, cx, cy + 8, c);
  lienzo.drawLine(cx, cy - 8, cx + 4, cy - 4, c);
  lienzo.drawLine(cx + 4, cy - 4, cx - 4, cy + 4, c);
  lienzo.drawLine(cx - 4, cy - 4, cx + 4, cy + 4, c);
  lienzo.drawLine(cx + 4, cy + 4, cx, cy + 8, c);
}
void senalLimite(int cx, int cy, uint8_t lim) {
  lienzo.fillCircle(cx, cy, 24, rgb(255, 59, 48));
  lienzo.fillCircle(cx, cy, 18, BLANCO);
  char s[5];
  if (lim == SIN_LIMITE) strcpy(s, "?"); else snprintf(s, sizeof s, "%u", lim);
  textoCentrado(s, cx, cy + 8, lim >= 100 ? &FreeSansBold9pt7b : &FreeSansBold12pt7b, NEGRO);
}

// ---------- Pantallas ----------
void pantallaAlerta(uint8_t e, bool fase) {
  bool rojo = e == ROJO;
  uint16_t fondo = rojo && fase ? rgb(110, 0, 0) : NEGRO;
  lienzo.fillScreen(fondo);
  lienzo.fillRect(0, 0, 160, 8, rojo && !fase ? rgb(90, 15, 10) : colorEstado(e));

  bool movil = info & INFO_MOVIL;
  if (movil) iconoMovil(20, 34); else iconoCamara(20, 34);

  // Distancia ("350 m"), redondeada a 10 m para que no baile
  char num[8]; const char *unidad = "m";
  if (distancia == SIN_DIST) strcpy(num, "--");
  else if (distancia >= 1000) { snprintf(num, sizeof num, "%u,%u", distancia / 1000, (distancia % 1000) / 100); unidad = "km"; }
  else snprintf(num, sizeof num, "%u", (unsigned)((distancia + 5) / 10 * 10));
  int wNum = anchoTexto(num, &FreeSansBold18pt7b), wUni = anchoTexto(unidad, &FreeSansBold9pt7b);
  int x0 = 42 + (118 - wNum - 4 - wUni) / 2;
  lienzo.setFont(&FreeSansBold18pt7b); lienzo.setTextColor(BLANCO); lienzo.setCursor(x0, 46); lienzo.print(num);
  lienzo.setFont(&FreeSansBold9pt7b); lienzo.setCursor(x0 + wNum + 4, 46); lienzo.print(unidad);

  textoCentrado(movil ? "CONTROL" : (info & INFO_SIN_SENTIDO) ? "SENTIDO ?" : "RADAR FIJO",
                80, 66, &FreeSans9pt7b, rojo ? BLANCO : rgb(170, 170, 175));
  lienzo.drawFastHLine(8, 74, 144, rojo ? rgb(255, 120, 110) : rgb(60, 60, 64));

  // Abajo: señal de límite | tu velocidad
  senalLimite(36, 101, limite);
  char vel[5];
  if (velocidad == SIN_VELOCIDAD) strcpy(vel, "--"); else snprintf(vel, sizeof vel, "%u", velocidad);
  textoCentrado(vel, 112, 110, &FreeSansBold18pt7b, rojo ? (fase ? BLANCO : rgb(255, 59, 48)) : BLANCO);
  lienzo.setFont(NULL); lienzo.setTextSize(1); lienzo.setTextColor(rojo ? BLANCO : rgb(140, 140, 145));
  lienzo.setCursor(100, 117); lienzo.print("km/h");
}

void pantallaBuscando(unsigned long t) {
  lienzo.fillScreen(NEGRO);
  uint8_t k = (t % 2000) < 1000 ? 255 : 110;     // late suave, como el LED
  uint16_t azul = rgb(0, k / 4, k);
  iconoBluetooth(80, 52, azul);
  textoCentrado("Esperando la app", 80, 86, &FreeSans9pt7b, rgb(0, 50, 140));
}

void pantallaAviso(uint8_t tipo) {
  uint16_t fondo = tipo == 1 ? rgb(10, 80, 255) : tipo == 2 ? rgb(140, 40, 230) : rgb(230, 230, 230);
  uint16_t letra = tipo == 3 ? NEGRO : BLANCO;
  lienzo.fillScreen(fondo);
  if (tipo == 1) { textoCentrado("RADAR FIJO", 80, 58, &FreeSansBold12pt7b, letra); textoCentrado("marcado", 80, 84, &FreeSans9pt7b, letra); }
  if (tipo == 2) { textoCentrado("MOVIL", 80, 50, &FreeSansBold12pt7b, letra); textoCentrado("CONTROL", 80, 76, &FreeSansBold12pt7b, letra); textoCentrado("marcado", 80, 100, &FreeSans9pt7b, letra); }
  if (tipo == 3) { textoCentrado("NO ES MI", 80, 58, &FreeSansBold12pt7b, letra); textoCentrado("SENTIDO", 80, 86, &FreeSansBold12pt7b, letra); }
}

// ---------- Los dos ojos (igual que la app: se abren, miran, parpadean y se cierran) ----------
const unsigned long OJOS_DURAN = 5800;
float suave(float x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
const float MIRADA[][3] = { {0,0,0},{900,0,0},{1300,-1,0},{1800,-1,0},{2300,1,0},{2900,1,0},{3200,.6,-.8},{3550,-.6,-.8},{3900,-.65,.6},{4250,.65,.6},{4650,0,0},{6000,0,0} };
void mirada(float t, float &gx, float &gy) {
  for (int i = 1; i < 12; i++) {
    if (t <= MIRADA[i][0]) {
      float k = suave((t - MIRADA[i - 1][0]) / (MIRADA[i][0] - MIRADA[i - 1][0]));
      gx = MIRADA[i - 1][1] + (MIRADA[i][1] - MIRADA[i - 1][1]) * k;
      gy = MIRADA[i - 1][2] + (MIRADA[i][2] - MIRADA[i - 1][2]) * k;
      return;
    }
  }
  gx = gy = 0;
}
float parpado(float t) {   // 0 = cerrado, 1 = abierto
  if (t < 350) return 0;
  if (t < 850) return suave((t - 350) / 500);
  if (t > 2400 && t < 2620) return 1 - sin((t - 2400) / 220 * PI) * .95;
  if (t < 4900) return 1;
  if (t < 5400) return 1 - suave((t - 4900) / 500);
  return 0;
}
// Cada estilo dibuja un cuadro en el instante t (ms). a = brillo (0..1) para aparecer y apagarse suave.
// cx, cy = centro (se corre un poquito cada vez). gx, gy = hacia dónde mira (-1..1). o = párpado (0 cerrado..1 abierto).
uint16_t rgbA(float r, float g, float b, float a) { return rgb(r * a, g * a, b * a); }

void ojosPastilla(float t, float cx, float cy, float a, float gx, float gy, float o) {     // 0: dos ojos blanco cálido
  uint16_t c = rgbA(255, 240, 215, a);
  float ew = 22, eh = 42, sep = 30;
  for (int s = -1; s <= 1; s += 2) {
    float cerca = (s == (gx > 0 ? 1 : gx < 0 ? -1 : 0)) ? 1 + .12 * fabs(gx) : 1 - .1 * fabs(gx);  // el ojo del lado al que mira, más grande
    float hh = max(eh * o * cerca, ew * .18f), ww = ew * cerca;
    float x = cx + s * sep + gx * 10, y = cy + gy * 13;
    int r = min(ww, hh) / 2;
    lienzo.fillRoundRect(x - ww / 2, y - hh / 2, ww, hh, r, c);
  }
}

void ojoVerde(float t, float cx, float cy, float a, float gx, float gy, float o) {         // 1: un ojo verde con iris
  const float ew = 116, eh = 58;
  uint16_t borde = rgbA(62, 224, 143, a), fondo = rgbA(3, 19, 11, a), brillo = rgbA(255, 255, 255, a * .85);
  if (o < .04) {   // cerrado: una línea apenas curvada
    for (int x = -ew / 2; x <= ew / 2; x++) { float k = (x + ew / 2) / ew; int y = cy + eh * .22 * 2 * k * (1 - k); lienzo.fillRect(cx + x, y, 1, 2, borde); }
    return;
  }
  float ir = eh * .4, ix = gx * ew * .26, iy = gy * eh * .17, sq = 1 - .22 * fabs(gx);
  float pr = ir * (.4 + .05 * sin(t / 400.0)), hx = ix - ir * .32 * sq, hy = iy - ir * .36, hr = ir * .13;
  for (int x = -ew / 2; x <= ew / 2; x++) {
    float k = (x + ew / 2) / ew, curva = 2 * k * (1 - k);
    int arriba = -eh * 1.05 * o * curva, abajo = eh * .95 * o * curva;
    for (int y = arriba; y <= abajo; y++) {
      float dx = (x - ix) / sq, dy = y - iy, d = sqrt(dx * dx + dy * dy);
      uint16_t c = fondo;
      if (d < pr) c = NEGRO;
      else if (d < ir) { float f = (d - pr) / (ir - pr); f = f < .5 ? .7 + f * .6 : 1.3 - f * .6; c = rgbA(62, 224, 143, a * f); }
      if ((x - hx) * (x - hx) + (y - hy) * (y - hy) < hr * hr) c = brillo;
      lienzo.drawPixel(cx + x, cy + y, c);
    }
    lienzo.fillRect(cx + x, cy + arriba - 1, 1, 2, borde);
    lienzo.fillRect(cx + x, cy + abajo, 1, 2, borde);
  }
}

void ojosCuriosos(float t, float cx, float cy, float a, float gx, float gy, float o) {    // 2: blancos redondos con pupila
  const int R = 25;
  uint16_t blanco = rgbA(255, 255, 255, a), pupila = rgbA(20, 24, 40, 1);
  for (int s = -1; s <= 1; s += 2) {
    int ex = cx + s * 36 + gx * 4, ey = cy + gy * 4;
    lienzo.fillCircle(ex, ey, R, blanco);
    int px = ex + gx * 12, py = ey + gy * 10;
    lienzo.fillCircle(px, py, 11, pupila);
    lienzo.fillCircle(px - 4, py - 4, 3, blanco);
    int tapa = (2 * R + 3) * (1 - o);                          // párpado que baja desde arriba
    if (tapa > 0) {
      lienzo.fillRect(ex - R - 2, ey - R - 2, 2 * R + 5, tapa, NEGRO);
      if (o < .97) lienzo.fillRect(ex - R + 4, ey - R - 2 + tapa, 2 * R - 7, 2, rgbA(140, 140, 150, a));
    }
  }
}

void ojosDormilon(float t, float cx, float cy, float a, float gx, float gy, float o) {    // 3: medio dormidos, con "z"
  const int R = 22;
  // abiertos a medias; a los 2,5 s se le cierran y se despierta de golpe
  float abre = o * (t < 2500 ? .42 + .04 * sin(t / 300.0) : t < 3300 ? .42 * (1 - suave((t - 2500) / 800)) : t < 3500 ? .75 : .42);
  uint16_t c = rgbA(255, 225, 170, a);
  for (int s = -1; s <= 1; s += 2) {
    int ex = cx + s * 34 + gx * 3, ey = cy - 6;
    lienzo.fillCircle(ex, ey, R, c);
    int tapa = (2 * R + 2) * (1 - abre);
    lienzo.fillRect(ex - R - 2, ey - R - 2, 2 * R + 5, tapa, NEGRO);
    lienzo.fillRect(ex - R + 1, ey - R - 2 + tapa, 2 * R - 1, 3, c);                  // borde del párpado
  }
  for (int i = 0; i < 2; i++) {                                // dos "z" que suben y se apagan
    float k = fmod(t / 1800.0 + i * .5, 1.0), za = a * (k < .2 ? k / .2 : 1 - (k - .2) / .8);
    lienzo.setFont(i ? &FreeSansBold9pt7b : &FreeSansBold12pt7b);
    lienzo.setTextColor(rgbA(150, 170, 255, za));
    lienzo.setCursor(cx + 52 + k * 14, cy - 18 - k * 34);
    lienzo.print("z");
  }
}

void ojosFelices(float t, float cx, float cy, float a, float gx, float gy, float o) {     // 4: ^ ^ contentos que saltan
  uint16_t c = rgbA(255, 214, 10, a), cachete = rgbA(255, 90, 120, a * .8);
  float salto = (t > 900 && t < 4600) ? fabs(sin(t / 260.0)) * -6 : 0;
  for (int s = -1; s <= 1; s += 2) {
    float ex = cx + s * 34 + gx * 8, ey = cy + 8 + salto;
    float medio = o * PI / 2;                                  // el arco "crece" desde arriba
    for (float ang = PI / 2 - medio; ang <= PI / 2 + medio; ang += .05)
      lienzo.fillCircle(ex + cos(ang) * 18, ey - sin(ang) * 18, 3, c);
    if (o > .5) lienzo.fillCircle(ex + s * 10, ey + 14, 6, cachete);
  }
}

void ojosRobot(float t, float cx, float cy, float a, float gx, float gy, float o) {       // 5: pantallitas celestes de robot
  uint16_t c = rgbA(0, 210, 255, a), claro = rgbA(190, 245, 255, a);
  int barrido = (int)(t / 12) % 60;
  for (int s = -1; s <= 1; s += 2) {
    int w = 42, h = max(26 * o, 2.0f), ex = cx + s * 32 + gx * 10, ey = cy + gy * 12;
    int x0 = ex - w / 2, y0 = ey - h / 2;
    lienzo.fillRect(x0, y0, w, h, c);
    for (int y = y0 + 2; y < y0 + h; y += 3) lienzo.drawFastHLine(x0, y, w, NEGRO);   // líneas de pantalla
    if (h > 6 && barrido < h) lienzo.drawFastHLine(x0, y0 + barrido, w, claro);       // barrido brillante
    lienzo.drawRect(x0 - 3, y0 - 3, w + 6, h + 6, rgbA(0, 90, 120, a));
  }
}

void pantallaOjos(unsigned long t, uint8_t semilla) {
  lienzo.fillScreen(NEGRO);
  float a = t < 300 ? t / 300.0 : t > 5400 ? max(0.0, 1 - (t - 5400) / 400.0) : 1;   // aparece y se apaga suave
  float gx, gy; mirada(t, gx, gy);
  float o = parpado(t);
  float cx = 80 + ((semilla % 7) - 3) * 3, cy = 64 + ((semilla / 7 % 5) - 2) * 3;   // cambia un poquito de lugar cada vez
  switch (estiloOjos) {
    case 1: ojoVerde(t, cx, cy, a, gx, gy, o); break;
    case 2: ojosCuriosos(t, cx, cy, a, gx, gy, o); break;
    case 3: ojosDormilon(t, cx, cy, a, gx, gy, o); break;
    case 4: ojosFelices(t, cx, cy, a, gx, gy, o); break;
    case 5: ojosRobot(t, cx, cy, a, gx, gy, o); break;
    default: ojosPastilla(t, cx, cy, a, gx, gy, o);
  }
}

void pantallaInicio() {
  lienzo.fillScreen(NEGRO);
  lienzo.fillRect(0, 0, 54, 8, colorEstado(VERDE));
  lienzo.fillRect(54, 0, 52, 8, colorEstado(NARANJA));
  lienzo.fillRect(106, 0, 54, 8, colorEstado(ROJO));
  textoCentrado("Radar Light", 80, 66, &FreeSansBold12pt7b, BLANCO);
  textoCentrado("pantalla v" VERSION, 80, 92, &FreeSans9pt7b, rgb(140, 140, 145));
}

void enviarPantalla() { tft.drawRGBBitmap(0, 0, lienzo.getBuffer(), 160, 128); }

// ---------- Mostrar el estado (LED + pantalla + sonido) ----------
unsigned long ojosDesde = 0, proximosOjos = 0;
uint8_t semillaOjos = 0;
uint32_t ultimaFirma = 0xFFFFFFFF;

void mostrar() {
  unsigned long t = millis();
  bool sinDatos = !conectado || (t - ultimoMensaje > SIN_DATOS_MS);
  uint8_t e = estado;
  bool fase = (t % 500) < 300;   // parpadeo del rojo

  // --- LED y sonidos (igual que la v0.3) ---
  if (t < avisoHasta) {
    // el LED queda con el color del botón mientras dura el aviso
  } else if (sinDatos) {
    led.setBrightness(40);
    if ((t % 2000) < 120) color(0, 60, 255); else color(0, 0, 0);
    estadoMostrado = 254;
  } else {
    led.setBrightness(brillo);
    if (e != estadoMostrado || hayNuevoEstado) {
      hayNuevoEstado = false;
      if (estadoMostrado == 254) {                        // recién conectado: saludo y ojos
        color(0, 255, 0); sonidoConectado(); delay(100);
        proximosOjos = millis();
      }
      if (e != estadoMostrado) {
        if (e == NARANJA) sonidoNaranja();
        if (e == ROJO) { sonidoRojo(); ultimoPitidoRojo = millis(); }
        if (e == APAGADO && estadoMostrado <= ROJO) proximosOjos = millis() + 3000;   // pasó el radar
      }
      estadoMostrado = e;
    }
    switch (e) {
      case VERDE:   color(0, 255, 0); break;
      case NARANJA: color(255, 110, 0); break;
      case ROJO:
        if (fase) color(255, 0, 0); else color(40, 0, 0);
        if ((flags & 2) && !(flags & 1) && millis() - ultimoPitidoRojo > PITIDO_ROJO_MS) {
          nota(MI7, 120);
          ultimoPitidoRojo = millis();
        }
        break;
      default: color(0, 0, 0);
    }
  }

  // --- Pantalla ---
  t = millis();
  if (t < avisoHasta) {
    uint32_t firma = 0xA0000000 | avisoBoton;
    if (firma != ultimaFirma) { pantallaAviso(avisoBoton); enviarPantalla(); ultimaFirma = firma; }
    return;
  }
  if (sinDatos) {
    uint32_t firma = 0xB0000000 | ((t % 2000) < 1000);
    if (firma != ultimaFirma) { pantallaBuscando(t); enviarPantalla(); ultimaFirma = firma; }
    ojosDesde = 0;
    return;
  }
  if (e != APAGADO) {
    ojosDesde = 0;
    uint32_t firma = ((uint32_t)e << 28) ^ ((uint32_t)distancia << 12) ^ ((uint32_t)limite << 4) ^ ((uint32_t)velocidad << 20) ^ (info << 1) ^ (e == ROJO ? fase : 0);
    if (firma != ultimaFirma) { pantallaAlerta(e, fase); enviarPantalla(); ultimaFirma = firma; }
    return;
  }
  // Sin radar: negro, y cada tanto los ojos
  if (verOjosYa) { verOjosYa = false; ojosDesde = 0; proximosOjos = t; }
  if (!ojosDesde && t >= proximosOjos) { ojosDesde = t ? t : 1; semillaOjos = esp_random() & 0xFF; }
  if (ojosDesde) {
    unsigned long dt = t - ojosDesde;
    if (dt < OJOS_DURAN) { pantallaOjos(dt, semillaOjos); enviarPantalla(); ultimaFirma = 0xC0000000; return; }
    ojosDesde = 0; proximosOjos = t + ojosCadaMs;
  }
  uint32_t firma = 0xD0000000 | ((info & INFO_GPS) ? 1 : 0);
  if (firma != ultimaFirma) {
    lienzo.fillScreen(NEGRO);
    if (!(info & INFO_GPS)) textoCentrado("sin GPS", 80, 120, &FreeSans9pt7b, rgb(70, 70, 75));
    enviarPantalla(); ultimaFirma = firma;
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BOTON, INPUT_PULLUP);
  ledcAttach(PIN_BUZZER, 2000, 8);      // PWM para el buzzer (paquete esp32 3.x)
  ledcWrite(PIN_BUZZER, 0);
  led.begin();
  led.setBrightness(60);

  SPI.begin(TFT_SCK, -1, TFT_MOSI, TFT_CS);   // pines de la pantalla (antes de tft.initR)
  tft.initR(TIPO_PANTALLA);
  tft.setRotation(ROTACION);
  tft.setSPISpeed(27000000);
  pantallaInicio(); enviarPantalla();

  color(0, 255, 0); delay(150); color(255, 110, 0); delay(150); color(255, 0, 0); delay(150); color(0, 0, 0);
  sonidoInicio();
  delay(600);
  iniciarBLE();
  Serial.println("Radar Light con pantalla v" VERSION ": esperando la app");
}

void loop() {
  leerBoton();
  mostrar();
  delay(10);
}
