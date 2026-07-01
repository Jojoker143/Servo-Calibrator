#include "Robot.h"
#include <Arduino.h>

// Store poses in PROGMEM to save RAM
const int STAND_POSE[] PROGMEM = {90, 90, 90, 90, 90, 90, 90, 90};
const int SIT_POSE[] PROGMEM = {45, 135, 45, 135, 45, 135, 45, 135};
const int WALK_POSE[] PROGMEM = {60, 120, 120, 60, 120, 60, 60, 120};
const int BACKWALK_POSE[] PROGMEM = {120, 60, 60, 120, 60, 120, 120, 60};
const int TURN_LEFT_POSE[] PROGMEM = {45, 135, 135, 45, 135, 45, 45, 135};
const int TURN_RIGHT_POSE[] PROGMEM = {135, 45, 45, 135, 45, 135, 135, 45};

Robot::Robot() : initialized(false), currentState(STATE_IDLE) {}

Robot::~Robot() {
    reset();
}

bool Robot::begin() {
    if (initialized) return true;
    
    if (!servoManager.begin()) {
        Serial.println(F("Failed to initialize ServoManager"));
        return false;
    }
    
    if (loadSettings()) {
        Serial.println(F("Settings loaded from EEPROM"));
    } else {
        Serial.println(F("Using default settings"));
    }
    
    moveToHome();
    initialized = true;
    currentState = STATE_HOME;
    return true;
}

void Robot::reset() {
    if (!initialized) return;
    moveToHome();
    initialized = false;
}

bool Robot::setServoAngle(int channel, int angle) {
    if (!initialized) return false;
    return servoManager.setAngle(channel, angle);
}

int Robot::getServoAngle(int channel) {
    if (!initialized) return -1;
    return servoManager.getAngle(channel);
}

bool Robot::setServoAngles(const int* angles, int count) {
    if (!initialized) return false;
    
    int channelMap[8] = {FL_SHOULDER, FL_ELBOW, BL_SHOULDER, BL_ELBOW,
                         FR_SHOULDER, FR_ELBOW, BR_SHOULDER, BR_ELBOW};
    
    for (int i = 0; i < count && i < 8; i++) {
        if (!servoManager.setAngle(channelMap[i], angles[i])) {
            return false;
        }
    }
    return true;
}

void Robot::setLegPose(int leg, int shoulderAngle, int elbowAngle) {
    int shoulderChannel, elbowChannel;
    
    switch(leg) {
        case 0: shoulderChannel = FL_SHOULDER; elbowChannel = FL_ELBOW; break;
        case 1: shoulderChannel = BL_SHOULDER; elbowChannel = BL_ELBOW; break;
        case 2: shoulderChannel = FR_SHOULDER; elbowChannel = FR_ELBOW; break;
        case 3: shoulderChannel = BR_SHOULDER; elbowChannel = BR_ELBOW; break;
        default: return;
    }
    
    servoManager.setAngle(shoulderChannel, shoulderAngle);
    servoManager.setAngle(elbowChannel, elbowAngle);
}

bool Robot::moveToHome() {
    if (!initialized) return false;
    executeHome();
    return true;
}

bool Robot::moveToStand() {
    if (!initialized) return false;
    currentState = STATE_STAND;
    executeStand();
    return true;
}

bool Robot::moveToSit() {
    if (!initialized) return false;
    currentState = STATE_SIT;
    executeSit();
    return true;
}

bool Robot::moveToWalk() {
    if (!initialized) return false;
    currentState = STATE_WALK;
    executeWalk();
    return true;
}

bool Robot::moveToBackWalk() {
    if (!initialized) return false;
    currentState = STATE_BACKWALK;
    executeBackWalk();
    return true;
}

bool Robot::moveToTurnLeft() {
    if (!initialized) return false;
    currentState = STATE_TURN_LEFT;
    executeTurnLeft();
    return true;
}

bool Robot::moveToTurnRight() {
    if (!initialized) return false;
    currentState = STATE_TURN_RIGHT;
    executeTurnRight();
    return true;
}

bool Robot::executePose(const int* angles, int count) {
    if (!initialized) return false;
    currentState = STATE_MANUAL;
    return setServoAngles(angles, count);
}

void Robot::executeHome() {
    servoManager.setAllAngles(HOME_ANGLE);
    currentState = STATE_HOME;
}

// Helper to read poses from PROGMEM
void Robot::executeStand() { 
    int pose[8];
    memcpy_P(pose, STAND_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

void Robot::executeSit() { 
    int pose[8];
    memcpy_P(pose, SIT_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

void Robot::executeWalk() { 
    int pose[8];
    memcpy_P(pose, WALK_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

void Robot::executeBackWalk() { 
    int pose[8];
    memcpy_P(pose, BACKWALK_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

void Robot::executeTurnLeft() { 
    int pose[8];
    memcpy_P(pose, TURN_LEFT_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

void Robot::executeTurnRight() { 
    int pose[8];
    memcpy_P(pose, TURN_RIGHT_POSE, sizeof(pose));
    setServoAngles(pose, 8); 
}

bool Robot::saveSettings() { return settings.saveToEEPROM(); }
bool Robot::loadSettings() { return settings.loadFromEEPROM(); }
bool Robot::resetSettings() { return settings.resetToDefaults(); }

void Robot::printStatus() {
    Serial.println(F("=== Robot Status ==="));
    Serial.print(F("Initialized: ")); Serial.println(initialized ? F("Yes") : F("No"));
    Serial.print(F("Current State: "));
    switch(currentState) {
        case STATE_IDLE: Serial.println(F("IDLE")); break;
        case STATE_HOME: Serial.println(F("HOME")); break;
        case STATE_STAND: Serial.println(F("STAND")); break;
        case STATE_SIT: Serial.println(F("SIT")); break;
        case STATE_WALK: Serial.println(F("WALK")); break;
        case STATE_BACKWALK: Serial.println(F("BACKWALK")); break;
        case STATE_TURN_LEFT: Serial.println(F("TURN LEFT")); break;
        case STATE_TURN_RIGHT: Serial.println(F("TURN RIGHT")); break;
        case STATE_MANUAL: Serial.println(F("MANUAL")); break;
        default: Serial.println(F("UNKNOWN"));
    }
    servoManager.printStatus();
}

String Robot::getStatusJSON() {
    String json = F("{\"state\":\"");
    switch(currentState) {
        case STATE_IDLE: json += F("idle"); break;
        case STATE_HOME: json += F("home"); break;
        case STATE_STAND: json += F("stand"); break;
        case STATE_SIT: json += F("sit"); break;
        case STATE_WALK: json += F("walk"); break;
        case STATE_BACKWALK: json += F("backwalk"); break;
        case STATE_TURN_LEFT: json += F("turnleft"); break;
        case STATE_TURN_RIGHT: json += F("turnright"); break;
        case STATE_MANUAL: json += F("manual"); break;
        default: json += F("unknown");
    }
    json += F("\",\"servos\":{");
    
    int channelMap[8] = {FL_SHOULDER, FL_ELBOW, BL_SHOULDER, BL_ELBOW,
                         FR_SHOULDER, FR_ELBOW, BR_SHOULDER, BR_ELBOW};
    const char* names[8] = {"FL_SHOULDER", "FL_ELBOW", "BL_SHOULDER", "BL_ELBOW",
                            "FR_SHOULDER", "FR_ELBOW", "BR_SHOULDER", "BR_ELBOW"};
    
    for (int i = 0; i < 8; i++) {
        if (i > 0) json += ",";
        json += "\"" + String(names[i]) + "\":" + String(servoManager.getAngle(channelMap[i]));
    }
    json += F("}}");
    return json;
}
