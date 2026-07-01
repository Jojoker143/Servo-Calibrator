#include "RobotSettings.h"
#include <EEPROM.h>

RobotSettings::RobotSettings() : initialized(false), dirty(false) {
    memset(&config, 0, sizeof(config));
}

RobotSettings::~RobotSettings() {
    if (dirty) saveToEEPROM();
}

bool RobotSettings::begin() {
    if (initialized) return true;
    if (!loadFromEEPROM()) resetToDefaults();
    initialized = true;
    return true;
}

bool RobotSettings::resetToDefaults() {
    setDefaults();
    dirty = true;
    return saveToEEPROM();
}

void RobotSettings::setDefaults() {
    config.magicNumber = EEPROM_MAGIC_NUMBER;
    config.version = 1;
    
    for (int i = 0; i < 16; i++) {
        config.servoOffsets[i] = 0;
        config.servoMappings[i] = i;
        config.maxSpeeds[i] = 50;
    }
    
    uint8_t defaultPoses[8][8] = {
        {90, 90, 90, 90, 90, 90, 90, 90},
        {90, 90, 90, 90, 90, 90, 90, 90},
        {45, 135, 45, 135, 45, 135, 45, 135},
        {60, 120, 120, 60, 120, 60, 60, 120},
        {120, 60, 60, 120, 60, 120, 120, 60},
        {45, 135, 135, 45, 135, 45, 45, 135},
        {135, 45, 45, 135, 45, 135, 135, 45},
        {90, 90, 90, 90, 90, 90, 90, 90}
    };
    
    for (int i = 0; i < 8; i++) {
        for (int j = 0; j < 8; j++) {
            config.defaultPoses[i][j] = defaultPoses[i][j];
        }
    }
    
    config.checksum = calculateChecksum();
}

uint32_t RobotSettings::calculateChecksum() {
    uint32_t sum = 0;
    uint8_t* bytes = (uint8_t*)&config;
    for (size_t i = 0; i < sizeof(config) - sizeof(uint32_t); i++) {
        sum += bytes[i];
    }
    return sum;
}

bool RobotSettings::validateConfig() {
    if (config.magicNumber != EEPROM_MAGIC_NUMBER) return false;
    if (config.version != 1) return false;
    if (config.checksum != calculateChecksum()) return false;
    return true;
}

bool RobotSettings::loadFromEEPROM() {
    EEPROM.get(EEPROM_START_ADDR, config);
    return validateConfig();
}

bool RobotSettings::saveToEEPROM() {
    config.checksum = calculateChecksum();
    EEPROM.put(EEPROM_START_ADDR, config);
    dirty = false;
    return true;
}

void RobotSettings::setServoOffset(int channel, int offset) {
    if (channel < 0 || channel > 15) return;
    config.servoOffsets[channel] = offset;
    dirty = true;
}

int RobotSettings::getServoOffset(int channel) {
    if (channel < 0 || channel > 15) return 0;
    return config.servoOffsets[channel];
}

void RobotSettings::setServoMapping(int channel, uint8_t mapping) {
    if (channel < 0 || channel > 15) return;
    config.servoMappings[channel] = mapping;
    dirty = true;
}

uint8_t RobotSettings::getServoMapping(int channel) {
    if (channel < 0 || channel > 15) return channel;
    return config.servoMappings[channel];
}

void RobotSettings::setServoMaxSpeed(int channel, uint16_t speed) {
    if (channel < 0 || channel > 15) return;
    config.maxSpeeds[channel] = speed;
    dirty = true;
}

uint16_t RobotSettings::getServoMaxSpeed(int channel) {
    if (channel < 0 || channel > 15) return 50;
    return config.maxSpeeds[channel];
}

void RobotSettings::setDefaultPose(int poseIndex, const uint8_t* angles) {
    if (poseIndex < 0 || poseIndex >= MAX_POSES) return;
    for (int i = 0; i < SERVOS_PER_POSE; i++) {
        config.defaultPoses[poseIndex][i] = angles[i];
    }
    dirty = true;
}

bool RobotSettings::getDefaultPose(int poseIndex, uint8_t* angles) {
    if (poseIndex < 0 || poseIndex >= MAX_POSES) return false;
    for (int i = 0; i < SERVOS_PER_POSE; i++) {
        angles[i] = config.defaultPoses[poseIndex][i];
    }
    return true;
}

void RobotSettings::printSettings() {
    Serial.println("=== Robot Settings ===");
    Serial.print("Magic: 0x"); Serial.println(config.magicNumber, HEX);
    Serial.print("Version: "); Serial.println(config.version);
    Serial.println("Servo Offsets:");
    for (int i = 0; i < 16; i++) {
        Serial.print("  Ch"); Serial.print(i); Serial.print(": ");
        Serial.print(config.servoOffsets[i]);
        if ((i + 1) % 4 == 0) Serial.println();
        else Serial.print(" | ");
    }
    Serial.println("Default Poses:");
    const char* poseNames[] = {"HOME", "STAND", "SIT", "WALK", 
                               "BACKWALK", "TURN_LEFT", "TURN_RIGHT", "CUSTOM"};
    for (int i = 0; i < 8; i++) {
        Serial.print("  "); Serial.print(poseNames[i]); Serial.print(": ");
        for (int j = 0; j < 8; j++) {
            Serial.print(config.defaultPoses[i][j]);
            if (j < 7) Serial.print(", ");
        }
        Serial.println();
    }
}
