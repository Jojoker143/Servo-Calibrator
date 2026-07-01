#ifndef SERVO_MANAGER_H
#define SERVO_MANAGER_H

#include "Config.h"
#include <Adafruit_PWMServoDriver.h>

class ServoManager {
private:
    Adafruit_PWMServoDriver pwm;
    int currentAngles[16];
    bool initialized;
    
    uint16_t angleToPulse(int angle);
    void setServoPulse(int channel, uint16_t pulse);
    
public:
    ServoManager();
    ~ServoManager();
    
    bool begin();
    void reset();
    
    bool setAngle(int channel, int angle, int speed = 0);
    int getAngle(int channel);
    bool setAngles(const int* angles, int count);
    bool setAllAngles(int angle);
    bool moveToAngle(int channel, int targetAngle, int speed);
    
    bool isInitialized() const { return initialized; }
    void printStatus();
};

#endif
