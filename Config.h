#ifndef CONFIG_H
#define CONFIG_H

#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

// =========================================================
// SYSTEM CONFIGURATION - STABLE
// =========================================================
#define FIRMWARE_VERSION "2.0.0"
#define DEBUG_ENABLED false
#define SERIAL_BAUD 115200   // STABLE (not too fast)

// =========================================================
// PCA9685 CONFIGURATION
// =========================================================
#define PCA9685_ADDRESS 0x40
#define SERVO_FREQUENCY 50
#define SERVO_PULSE_MIN 150
#define SERVO_PULSE_MAX 600

// =========================================================
// SERVO CHANNEL MAPPING
// =========================================================
#define FL_SHOULDER 0
#define FL_ELBOW    3
#define BL_SHOULDER 4
#define BL_ELBOW    7
#define FR_SHOULDER 8
#define FR_ELBOW    11
#define BR_SHOULDER 12
#define BR_ELBOW    15

#define MIN_ANGLE 0
#define MAX_ANGLE 180
#define HOME_ANGLE 90

#define EEPROM_MAGIC_NUMBER 0xDEADBEEF
#define EEPROM_START_ADDR 0

#define CMD_PING       "PING"
#define CMD_MOVE       "MOVE"
#define CMD_HOME       "HOME"
#define CMD_POSE       "POSE"
#define CMD_SAVE       "SAVE"
#define CMD_LOAD       "LOAD"
#define CMD_STATUS     "STATUS"
#define CMD_RESET      "RESET"
#define CMD_STAND      "STAND"
#define CMD_SIT        "SIT"
#define CMD_WALK       "WALK"
#define CMD_BACKWALK   "BACKWALK"
#define CMD_TURN_LEFT  "TURNLEFT"
#define CMD_TURN_RIGHT "TURNRIGHT"

#endif
