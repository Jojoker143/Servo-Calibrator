#ifndef ROBOT_SETTINGS_H
#define ROBOT_SETTINGS_H

#include "Config.h"
#include <Arduino.h>

struct RobotConfig {
    uint32_t magicNumber;
    uint32_t version;
    int16_t servoOffsets[16];
    uint8_t servoMappings[16];
    uint16_t maxSpeeds[16];
    uint8_t defaultPoses[8][8];
    uint32_t checksum;
};

class RobotSettings {
private:
    RobotConfig config;
    bool initialized;
    bool dirty;
    
    uint32_t calculateChecksum();
    bool validateConfig();
    void setDefaults();
    
public:
    RobotSettings();
    ~RobotSettings();
    
    bool begin();
    bool resetToDefaults();
    
    bool loadFromEEPROM();
    bool saveToEEPROM();
    
    void setServoOffset(int channel, int offset);
    int getServoOffset(int channel);
    void setServoMapping(int channel, uint8_t mapping);
    uint8_t getServoMapping(int channel);
    void setServoMaxSpeed(int channel, uint16_t speed);
    uint16_t getServoMaxSpeed(int channel);
    void setDefaultPose(int poseIndex, const uint8_t* angles);
    bool getDefaultPose(int poseIndex, uint8_t* angles);
    
    bool isInitialized() const { return initialized; }
    bool isDirty() const { return dirty; }
    void clearDirty() { dirty = false; }
    void printSettings();
    
    static const int MAX_POSES = 8;
    static const int SERVOS_PER_POSE = 8;
};

#endif
