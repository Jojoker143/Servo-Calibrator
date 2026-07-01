#ifndef ROBOT_H
#define ROBOT_H

#include "Config.h"
#include "ServoManager.h"
#include "RobotSettings.h"
#include <Arduino.h>
#include <string.h>  // For memcpy_P

class Robot {
private:
    ServoManager servoManager;
    RobotSettings settings;
    bool initialized;
    
    enum RobotState {
        STATE_IDLE,
        STATE_HOME,
        STATE_STAND,
        STATE_SIT,
        STATE_WALK,
        STATE_BACKWALK,
        STATE_TURN_LEFT,
        STATE_TURN_RIGHT,
        STATE_MANUAL
    };
    RobotState currentState;
    
    void executeStand();
    void executeSit();
    void executeWalk();
    void executeBackWalk();
    void executeTurnLeft();
    void executeTurnRight();
    void executeHome();
    void setLegPose(int leg, int shoulderAngle, int elbowAngle);
    
public:
    Robot();
    ~Robot();
    
    bool begin();
    void reset();
    
    bool setServoAngle(int channel, int angle);
    int getServoAngle(int channel);
    bool setServoAngles(const int* angles, int count);
    
    bool moveToHome();
    bool moveToStand();
    bool moveToSit();
    bool moveToWalk();
    bool moveToBackWalk();
    bool moveToTurnLeft();
    bool moveToTurnRight();
    bool executePose(const int* angles, int count);
    
    RobotSettings& getSettings() { return settings; }
    bool saveSettings();
    bool loadSettings();
    bool resetSettings();
    
    bool isInitialized() const { return initialized; }
    void printStatus();
    String getStatusJSON();
};

#endif
