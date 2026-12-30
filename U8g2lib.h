#pragma once
#include "Arduino.h"
extern "C" PINLAB(oledWidth) int oledWidth(const char* text);

constexpr int U8G2_R0=0, U8X8_PIN_NONE=255;
constexpr int u8g2_font_6x10_tf=10, u8g2_font_6x12_tf=12, u8g2_font_ncenB08_tr=10,
  u8g2_font_ncenB14_tr=18, u8g2_font_unifont_t_chinese2=16, u8g2_font_wqy12_t_gb2312=12,
  u8g2_font_wqy12_t_chinese2=12;

struct U8G2 : Adafruit_SSD1306 {
  int clock,data,height=10,color=1;
  U8G2(int rotation,int reset=U8X8_PIN_NONE,int scl=U8X8_PIN_NONE,int sda=U8X8_PIN_NONE)
    :Adafruit_SSD1306(128,64,&Wire),clock(scl),data(sda){}
  bool begin(){
    if(clock!=U8X8_PIN_NONE && data!=U8X8_PIN_NONE) Wire.begin(data,clock);
    return Adafruit_SSD1306::begin();
  }
  void clearBuffer(){ clearDisplay(); }
  void sendBuffer(){ display(); }
  void firstPage(){ clearBuffer(); }
  bool nextPage(){ sendBuffer(); return false; }
  void setFont(int h){ height=h; setTextSize(h>=18 ? 2 : 1); }
  void enableUTF8Print(){}
  void setCursor(int x,int y){ Adafruit_SSD1306::setCursor(x,y-height); }
  int drawStr(int x,int y,const char* text){
    setCursor(x,y); print(text); return oledWidth(text);
  }
  int getUTF8Width(const char* text){ return oledWidth(text); }
  int drawUTF8(int x,int y,const char* text){ return drawStr(x,y,text); }
  int getDisplayWidth(){ return 128; }
  int getDisplayHeight(){ return 64; }
  void setDrawColor(int c){ color=c; setTextColor(c); }
  void drawPixel(int x,int y){ Adafruit_SSD1306::drawPixel(x,y,color); }
  void drawBox(int x,int y,int w,int h){
    for(int j=0;j<h;j++) for(int i=0;i<w;i++) drawPixel(x+i,y+j);
  }
  void drawFrame(int x,int y,int w,int h){
    drawBox(x,y,w,1); drawBox(x,y+h-1,w,1);
    drawBox(x,y,1,h); drawBox(x+w-1,y,1,h);
  }
};
using U8G2_SSD1306_128X64_NONAME_F_HW_I2C=U8G2;
using U8G2_SSD1306_128X64_NONAME_1_HW_I2C=U8G2;
using U8G2_SSD1306_128X64_NONAME_2_HW_I2C=U8G2;
using U8G2_SH1106_128X64_NONAME_F_HW_I2C=U8G2;
