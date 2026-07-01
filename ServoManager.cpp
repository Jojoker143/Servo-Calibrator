#include "ServoManager.h"
#include <Arduino.h>

ServoManager::ServoManager() : initialized(false) {
    for (int i = 0; i < 16; i++) {
        currentAngles[i] = HOME_ANGLE;
    }
}

ServoManager::~ServoManager() {
    reset();
}

bool ServoManager::begin() {
    if (initialized) return true;
    
    pwm.begin();
    pwm.setOscillatorFrequency(27000000);
    pwm.setPWMFreq(SERVO_FREQUENCY);
    delay(10);
    
    for (int i = 0; i < 16; i++) {
        setAngle(i, HOME_ANGLE);
    }
    
    initialized = true;
    return true;
}

void ServoManager::reset() {
    if (!initialized) return;
    for (int i = 0; i < 16; i++) {
        setAngle(i, HOME_ANGLE);
    }
    delay(100);
}

uint16_t ServoManager::angleToPulse(int angle) {
    angle = constrain(angle, MIN_ANGLE, MAX_ANGLE);
    return map(angle, MIN_ANGLE, MAX_ANGLE, SERVO_PULSE_MIN, SERVO_PULSE_MAX);
}

void ServoManager::setServoPulse(int channel, uint16_t pulse) {
    if (!initialized || channel < 0 || channel > 15) return;
    pwm.setPWM(channel, 0, pulse);
}

bool ServoManager::setAngle(int channel, int angle, int speed) {
    if (!initialized || channel < 0 || channel > 15) return false;
    
    angle = constrain(angle, MIN_ANGLE, MAX_ANGLE);
    currentAngles[channel] = angle;
    
    if (speed == 0) {
        setServoPulse(channel, angleToPulse(angle));
    } else {
        moveToAngle(channel, angle, speed);
    }
    return true;
}

int ServoManager::getAngle(int channel) {
    if (!initialized || channel < 0 || channel > 15) return -1;
    return currentAngles[channel];
}

bool ServoManager::setAngles(const int* angles, int count) {
    if (!initialized) return false;
    bool success = true;
    for (int i = 0; i < count && i < 16; i++) {
        if (!setAngle(i, angles[i])) success = false;
    }
    return success;
}

bool ServoManager::setAllAngles(int angle) {
    if (!initialized) return false;
    bool success = true;
    for (int i = 0; i < 16; i++) {
        if (!setAngle(i, angle)) success = false;
    }
    return success;
}

bool ServoManager::moveToAngle(int channel, int targetAngle, int speed) {
    if (!initialized || channel < 0 || channel > 15) return false;
    
    targetAngle = constrain(targetAngle, MIN_ANGLE, MAX_ANGLE);
    int currentAngle = currentAngles[channel];
    int steps = abs(targetAngle - currentAngle);
    
    if (steps == 0) return true;
    
    int stepSize = max(1, speed / 10);
    int delayTime = max(1, 20 - speed / 10);
    
    if (targetAngle > currentAngle) {
        for (int angle = currentAngle; angle <= targetAngle; angle += stepSize) {
            setServoPulse(channel, angleToPulse(angle));
            delay(delayTime);
        }
    } else {
        for (int angle = currentAngle; angle >= targetAngle; angle -= stepSize) {
            setServoPulse(channel, angleToPulse(angle));
            delay(delayTime);
        }
    }
    
    setServoPulse(channel, angleToPulse(targetAngle));
    currentAngles[channel] = targetAngle;
    return true;
}

void ServoManager::printStatus() {
    Serial.println("=== Servo Manager Status ===");
    Serial.print("Initialized: ");
    Serial.println(initialized ? "Yes" : "No");
    Serial.println("Channel Angles:");
    for (int i = 0; i < 16; i++) {
        if (currentAngles[i] != -1) {
            Serial.print("  Ch");
            Serial.print(i);
            Serial.print(": ");
            Serial.print(currentAngles[i]);
            Serial.print("°");
            if ((i + 1) % 4 == 0) Serial.println();
            else Serial.print(" | ");
        }
    }
    Serial.println();
}
