#pragma once
#include <stdint.h>
#include <stdio.h>
#include <math.h>
#include <string.h>
#include <stdlib.h>

using byte = uint8_t;
using boolean = bool;
constexpr int LOW=0, HIGH=1, INPUT=0, OUTPUT=1, INPUT_PULLUP=2;
#include "Target.h"
#ifdef ESP32
struct EspClass {
  const char* getChipModel() const { return PINLAB_CHIP; }
  uint32_t getFlashChipSize() const { return PINLAB_FLASH << 20; }
  uint32_t getPsramSize() const { return PINLAB_PSRAM << 20; }
};
inline EspClass ESP;
inline bool psramFound(){ return PINLAB_PSRAM != 0; }
#endif
#define PROGMEM
#define F(s) s
using __FlashStringHelper = char;
inline bool isDigit(char c){ return c>='0' && c<='9'; }
inline void randomSeed(unsigned long seed){ if(seed) srand(seed); }
inline long random(long limit){ return limit>0 ? rand()%limit : 0; }
inline long random(long first,long last){ return last>first ? first+random(last-first) : first; }
#define PINLAB(name) __attribute__((import_module("lab"),import_name(#name)))
extern "C" {
  PINLAB(mode) void pinMode(int,int);
  PINLAB(write) void digitalWrite(int,int);
  PINLAB(read) int digitalRead(int);
  PINLAB(adc) int analogRead(int);
#ifdef ARDUINO_ARCH_RENESAS_UNO
  PINLAB(resolution) void analogReadResolution(int bits);
#endif
  PINLAB(pwm) void analogWrite(int,int);
  PINLAB(wait) void delay(unsigned long);
  PINLAB(time) unsigned long millis();
  PINLAB(micros) unsigned long micros();
  PINLAB(serialInput) int serialInput(bool consume);
  PINLAB(adjustClock) void adjustClock(bool secondary,uint32_t timestamp);
  PINLAB(sound) void sound(int,int,int);
  PINLAB(tfOpen) int tfOpen(const char*);
  PINLAB(tfRead) int tfRead(int,int);
  PINLAB(dfCommand) int dfCommand(int,int,int,int);
  PINLAB(audioFile) int audioFile(int,int,int,const char*,int);
  PINLAB(print) void labPrint(int,const char*);
  PINLAB(screen) void screen(int,int,int,int);
  PINLAB(oledRect) void oledRect(int x,int y,int w,int h,int color);
  PINLAB(device) int device(int,int);
  PINLAB(microphone) int inmp441Read(int sck,int ws,int sd,bool right=false);
  PINLAB(tftDraw) void tftDraw(int op,int x,int y,int a,int b,int color);
  PINLAB(st7789Draw) void st7789Draw(int op,int x,int y,int a,int b,int color);
  PINLAB(i2cTransfer) int i2cTransfer(bool secondary,int address,uint8_t* data,int len,bool read);
  PINLAB(rtcOutput) void rtcOutput(bool secondary,int frequency,bool oscillator);
}
inline void tone(int p,int hz,int ms=0){ sound(p,hz,ms); }
inline void noTone(int p){ sound(p,0,0); }
inline long map(long v,long a,long b,long c,long d){ return (v-a)*(d-c)/(b-a)+c; }
struct Printer {
  int channel=0;
  void begin(int){}
  void print(const char* s){ labPrint(channel,s); }
  void print(char* s){ labPrint(channel,s); }
  void print(char c){ char s[]={c,0}; print(s); }
  void print(double v,int digits=2){ char s[64]; snprintf(s,sizeof s,"%.*f",digits,v); print(s); }
  template<class T> void print(T v){
    if constexpr (__is_floating_point(T)) print(double(v),2);
    else { char s[32]; snprintf(s,sizeof s,"%lld",(long long)v); print(s); }
  }
  void println(){ print("\n"); }
  template<class T> void println(T v){ print(v); println(); }
  void printf(const char* fmt,...){
    char s[512]; __builtin_va_list args; __builtin_va_start(args,fmt);
    vsnprintf(s,sizeof s,fmt,args); __builtin_va_end(args); print(s);
  }
};
struct SerialPort : Printer {
  int available(){ return serialInput(false); }
  int read(){ return serialInput(true); }
};
inline SerialPort Serial;
struct TwoWire {
  bool secondary=false;
  uint8_t address=0,tx[34]={},rx[32]={};
  int count=0,received=0,cursor=0;
  void begin(int sda=SDA,int scl=SCL){ if(!secondary) screen(5,sda,scl,0); }
  void beginTransmission(uint8_t addr){ address=addr; count=0; }
  size_t write(uint8_t value){
    if(count>=34) return 0;
    tx[count++]=value;
    return 1;
  }
  size_t write(const uint8_t* bytes,size_t len){
    size_t i=0;
    while(i<len && write(bytes[i])) i++;
    return i;
  }
  uint8_t endTransmission(bool stop=true){ return i2cTransfer(secondary,address,tx,count,false); }
  int requestFrom(uint8_t addr,size_t len,bool stop=true){
    cursor=0;
    received=i2cTransfer(secondary,addr,rx,len>32?32:len,true);
    return received;
  }
  int available() const { return received-cursor; }
  int read(){ return available()?rx[cursor++]:-1; }
};
inline TwoWire Wire;
#ifdef ARDUINO_UNOWIFIR4
inline TwoWire Wire1{true};
struct ArduinoLEDMatrix {
  bool begin(){ clear(); return true; }
  void clear(){ for(int row=0;row<8;row++) screen(8,row,0,0); }
  void loadFrame(const uint32_t* frame){
    for(int row=0;row<8;row++){
      int bits=0;
      for(int col=0;col<12;col++){
        int offset=row*12+col;
        bits=bits*2+((frame[offset/32]>>(31-offset%32))&1);
      }
      screen(8,row,bits,0);
    }
  }
  template<class T> void renderBitmap(const T (&pixels)[8][12],int rows,int cols){
    if(rows!=8 || cols!=12) __builtin_trap();
    for(int row=0;row<8;row++){
      int bits=0;
      for(int col=0;col<12;col++) bits=bits*2+(pixels[row][col]!=0);
      screen(8,row,bits,0);
    }
  }
};
#endif
constexpr int SSD1306_SWITCHCAPVCC=2, SSD1306_WHITE=1, WHITE=1, BLACK=0, SSD1306_BLACK=0;
struct Adafruit_SSD1306 : Printer {
  bool secondary;
  Adafruit_SSD1306(int,int,TwoWire* wire,int=-1,uint32_t=400000,uint32_t=100000):secondary(wire && wire->secondary){ channel=1; }
  bool begin(int=2,int address=0x3c){ return address==0x3c && device(1,secondary); }
  void clearDisplay(){ screen(0,0,0,0); }
  void setCursor(int x,int y){ screen(1,x,y,0); }
  void setTextSize(int n){ screen(2,n,0,0); }
  void setTextColor(int c){ screen(3,c,0,0); }
  void display(){ screen(4,secondary,0,0); }
  void drawPixel(int x,int y,int c){ screen(6,x,y,c); }
  void fillRect(int x,int y,int w,int h,int c){
    if(w>0 && h>0) oledRect(x,y,w,h,c);
  }
  void drawCircle(int x,int y,int radius,int color){
    for(int a=radius,b=0,error=1-radius; a>=b; ){
      drawPixel(x+a,y+b,color); drawPixel(x-a,y+b,color);
      drawPixel(x+a,y-b,color); drawPixel(x-a,y-b,color);
      drawPixel(x+b,y+a,color); drawPixel(x-b,y+a,color);
      drawPixel(x+b,y-a,color); drawPixel(x-b,y-a,color);
      ++b;
      if(error<0) error+=2*b+1;
      else { --a; error+=2*(b-a)+1; }
    }
  }
  void drawBitmap(int x,int y,const uint8_t* b,int w,int h,int c){
    for(int j=0;j<h;j++) for(int i=0;i<w;i++)
      if(b[j*((w+7)/8)+i/8] & (128>>(i%8))) drawPixel(x+i,y+j,c);
  }
};
constexpr uint16_t ST77XX_BLACK=0, ST77XX_WHITE=0xffff, ST77XX_RED=0xf800,
  ST77XX_GREEN=0x07e0, ST77XX_BLUE=0x001f, ST77XX_YELLOW=0xffe0,
  ST77XX_MAGENTA=0xf81f, ST77XX_CYAN=0x07ff, ST77XX_ORANGE=0xfc00;
constexpr int INITR_BLACKTAB=0, INITR_REDTAB=1, INITR_GREENTAB=2;
template<int W,int H,int Channel> struct ColorTFT : Printer {
  int cs,dc,rst,mosi,sck,rotation=0;
  ColorTFT(int cs,int dc,int rst=-1):ColorTFT(cs,dc,MOSI,SCK,rst){}
  ColorTFT(int cs,int dc,int mosi,int sck,int rst)
    :cs(cs),dc(dc),rst(rst),mosi(mosi),sck(sck){ channel=Channel; }
  void tftDraw(int op,int x,int y,int a,int b,int color){
    if constexpr(Channel==3) ::st7789Draw(op,x,y,a,b,color);
    else ::tftDraw(op,x,y,a,b,color);
  }
  void begin(){ rotation=0; tftDraw(0,cs,dc,rst,mosi,sck); }
  static uint16_t color565(uint8_t r,uint8_t g,uint8_t b){
    return ((r&248)<<8)|((g&252)<<3)|(b>>3);
  }
  void setRotation(int r){ rotation=r&3; tftDraw(1,rotation,0,0,0,0); }
  int width() const { return rotation&1 ? H : W; }
  int height() const { return rotation&1 ? W : H; }
  void fillScreen(uint16_t c){ fillRect(0,0,width(),height(),c); }
  void fillRect(int x,int y,int w,int h,uint16_t c){ tftDraw(2,x,y,w,h,c); }
  void drawPixel(int x,int y,uint16_t c){ fillRect(x,y,1,1,c); }
  void drawRect(int x,int y,int w,int h,uint16_t c){ tftDraw(3,x,y,w,h,c); }
  void drawLine(int x,int y,int u,int v,uint16_t c){ tftDraw(4,x,y,u,v,c); }
  void fillCircle(int x,int y,int r,uint16_t c){ tftDraw(5,x,y,r,0,c); }
  void drawCircle(int x,int y,int r,uint16_t c){ tftDraw(6,x,y,r,0,c); }
  void setCursor(int x,int y){ tftDraw(7,x,y,0,0,0); }
  void setTextSize(int n){ tftDraw(8,n,0,0,0,0); }
  void setTextColor(uint16_t c){ tftDraw(9,0,0,0,0,c); }
};
struct Adafruit_ST7735 : ColorTFT<128,160,2> {
  using ColorTFT::ColorTFT;
  void initR(int tab=INITR_BLACKTAB){ begin(); }
};
struct Adafruit_ST7789 : ColorTFT<240,320,3> {
  using ColorTFT::ColorTFT;
  void init(uint16_t w,uint16_t h,uint8_t mode=0){
    if(w!=240 || h!=320) { tftDraw(10,w,h,0,0,0); return; }
    begin();
  }
};
struct DateTime {
  int yr,mo,dayOfMonth,hr,min,sec;
  static int days(int y,int m){
    constexpr int lengths[]={0,31,28,31,30,31,30,31,31,30,31,30,31};
    return lengths[m]+(m==2 && y%4==0);
  }
  DateTime(int y,int m,int d,int h=0,int mm=0,int s=0)
    :yr(y<100 ? y+2000 : y),mo(m),dayOfMonth(d),hr(h),min(mm),sec(s){}
  DateTime(unsigned long t=946684800UL):DateTime(2000,1,1,t/3600%24,t/60%60,t%60){
    if(t<946684800UL){ yr=0; return; }
    int remaining=(t-946684800UL)/86400;
    while(remaining>=365+(yr%4==0)){ remaining-=365+(yr%4==0); yr++; }
    while(remaining>=days(yr,mo)){ remaining-=days(yr,mo); mo++; }
    dayOfMonth=remaining+1;
  }
  explicit DateTime(const char* iso):DateTime(2000,0,0){
    if(sscanf(iso,"%4d-%2d-%2dT%2d:%2d:%2d",&yr,&mo,&dayOfMonth,&hr,&min,&sec)!=6) yr=0;
  }
  DateTime(const char* date,const char* time):DateTime(2000,0,0){
    char monthName[4];
    if(sscanf(date,"%3s %d %d",monthName,&dayOfMonth,&yr)!=3 ||
      sscanf(time,"%d:%d:%d",&hr,&min,&sec)!=3) return;
    const char* names="JanFebMarAprMayJunJulAugSepOctNovDec";
    const char* match=strstr(names,monthName);
    if(match) mo=(match-names)/3+1;
  }
  bool isValid() const {
    return yr>=2000 && yr<=2099 && mo>=1 && mo<=12 && dayOfMonth>0 && dayOfMonth<=days(yr,mo)
      && hr>=0 && hr<24 && min>=0 && min<60 && sec>=0 && sec<60;
  }
  int year() const { return yr; }
  int month() const { return mo; }
  int day() const { return dayOfMonth; }
  int hour() const { return hr; }
  int minute() const { return min; }
  int second() const { return sec; }
  unsigned long unixtime() const {
    if(!isValid()) return 0;
    unsigned long n=(yr-2000)*365+(yr-1997)/4+dayOfMonth-1;
    for(int i=1;i<mo;i++) n+=days(yr,i);
    return 946684800UL+n*86400UL+hr*3600+min*60+sec;
  }
  char* toString(char* format) const {
    for(char* p=format;*p;p++){
      int v;
      if(!strncmp(p,"YYYY",4)){ p[0]='2'; p[1]='0'; p+=2; v=yr%100; }
      else if(!strncmp(p,"YY",2)) v=yr%100;
      else if(!strncmp(p,"MM",2)) v=mo;
      else if(!strncmp(p,"DD",2)) v=dayOfMonth;
      else if(!strncmp(p,"hh",2)) v=hr;
      else if(!strncmp(p,"mm",2)) v=min;
      else if(!strncmp(p,"ss",2)) v=sec;
      else continue;
      *p++='0'+v/10; *p='0'+v%10;
    }
    return format;
  }
};
enum Ds3231SqwPinMode {DS3231_OFF=0,DS3231_SquareWave1Hz=1,DS3231_SquareWave1kHz=1024,
  DS3231_SquareWave4kHz=4096,DS3231_SquareWave8kHz=8192};
struct RTC_DS3231 {
  bool secondary=false;
  bool begin(TwoWire* bus=&Wire){ secondary=bus->secondary; return device(2,secondary); }
  DateTime now(){ return {(unsigned long)device(3,secondary)}; }
  void adjust(const DateTime& value){ if(value.isValid()) adjustClock(secondary,value.unixtime()); }
  bool lostPower(){ return device(8,secondary); }
  void writeSqwPinMode(Ds3231SqwPinMode mode){rtcOutput(secondary,mode,false);}
  void enable32K(){rtcOutput(secondary,1,true);}
  void disable32K(){rtcOutput(secondary,0,true);}
};
struct RTC_PCF8563 {
  bool begin(){ return device(6,0); }
  DateTime now(){ return {(unsigned long)device(7,0)}; }
};
constexpr int FILE_READ=0;
struct File {
  int id=0, length=0, cursor=0;
  operator bool() const { return id!=0; }
  int size() const { return length; }
  int available() const { return length-cursor; }
  int read(){ return available() ? tfRead(id,cursor++) : -1; }
  void close(){ id=length=cursor=0; }
};
struct Card {
  bool begin(int cs=SS){ return device(4,cs); }
  bool exists(const char* path){ return tfOpen(path)!=0; }
  File open(const char* path,int mode=FILE_READ){
    int id=mode==FILE_READ ? tfOpen(path) : 0;
    return {id,id ? tfRead(id,-1) : 0};
  }
};
inline Card SD;
struct Audio {
  int bclk=-1,lrc=-1,din=-1,volume=10;
  void setPinout(int b,int l,int d){ bclk=b; lrc=l; din=d; }
  void setVolume(int v){ volume=v<0 ? 0 : v>21 ? 21 : v; audioFile(bclk,lrc,din,nullptr,volume); }
  bool connecttoFS(Card&,const char* path){ return audioFile(bclk,lrc,din,path,volume); }
  void stopSong(){ audioFile(bclk,lrc,din,nullptr,-1); }
  void loop(){}
};
constexpr int SERIAL_8N1=0;
struct SoftwareSerial {
  int rx,tx,baud=0;
  SoftwareSerial(int r,int t):rx(r),tx(t){}
  void begin(int speed){ baud=speed; }
};
struct HardwareSerial : SoftwareSerial {
  HardwareSerial(int port):SoftwareSerial(port==2 ? 16 : 0,port==2 ? 17 : 1){}
  void begin(int speed,int config=SERIAL_8N1,int r=-1,int t=-1){
    baud=speed;
    if(r>=0) rx=r;
    if(t>=0) tx=t;
  }
};
inline HardwareSerial Serial1(1),Serial2(2);
constexpr int DFPlayerPlayFinished=5, DFPlayerError=6, DFPLAYER_DEVICE_SD=2;
struct DFRobotDFPlayerMini {
  int rx=-1,tx=-1,event=0;
  int command(int op,int arg=0){ return dfCommand(rx,tx,op,arg); }
  bool begin(SoftwareSerial& port,bool ack=true,bool reset=true){
    rx=port.baud==9600 ? port.rx : -1; tx=port.tx;
    return command(0);
  }
  void play(int n){ command(3,n); }
  void next(){ command(1); }
  void previous(){ command(2); }
  void volume(int n){ command(6,n); }
  void volumeUp(){ command(4); }
  void volumeDown(){ command(5); }
  void start(){ command(13); }
  void pause(){ command(14); }
  void stop(){ command(22); }
  void loop(int n){ command(8,n); }
  void enableLoop(){ command(25,1); }
  void disableLoop(){ command(25,0); }
  void enableLoopAll(){ command(17,1); }
  void disableLoopAll(){ command(17,0); }
  void playFolder(int folder,int n){ command(15,folder*256+n); }
  void playMp3Folder(int n){ command(18,n); }
  int readVolume(){ return command(67); }
  int readState(){ return command(66); }
  int readFileCounts(int device=DFPLAYER_DEVICE_SD){ return command(72); }
  int readCurrentFileNumber(int device=DFPLAYER_DEVICE_SD){ return command(76); }
  bool available(){ event=command(100); return event!=0; }
  int readType(){ return event<0 ? DFPlayerError : DFPlayerPlayFinished; }
  int read(){ return event<0 ? -event : event; }
};
inline void matrixRow(int pin,int row,byte bits){ screen(7,pin,row,bits); }
