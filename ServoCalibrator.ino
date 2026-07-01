/*
  Titan Mk-II Servo Calibrator
  Arduino UNO + PCA9685
  WITH EEPROM DEFAULTS
*/

#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <EEPROM.h>

Adafruit_PWMServoDriver pwm = Adafruit_PWMServoDriver(0x40);

#define SERVO_FREQ 50
#define SERVOMIN 150
#define SERVOMAX 600

// EEPROM Addresses
#define EEPROM_MAGIC_ADDR 0
#define EEPROM_DEFAULT_ADDR 4
#define EEPROM_FACTORY_ADDR 36

int servoAngle[16];
char serialBuffer[40];
byte serialIndex = 0;

// Factory defaults (90° for all)
const int FACTORY_DEFAULTS[16] = {
    90, 90, 90, 90, 90, 90, 90, 90,
    90, 90, 90, 90, 90, 90, 90, 90
};

// =========================================================
// SETUP
// =========================================================

void setup()
{
    Serial.begin(115200);
    pwm.begin();
    pwm.setPWMFreq(SERVO_FREQ);
    delay(500);

    if(loadDefaults())
    {
        Serial.println(F("✅ Custom defaults loaded from EEPROM"));
    }
    else
    {
        Serial.println(F("⚠️  Using factory defaults (90°)"));
        saveDefaults(FACTORY_DEFAULTS);
    }

    for(int i=0; i<16; i++)
    {
        servoAngle[i] = getDefaultAngle(i);
        moveServo(i, servoAngle[i]);
    }

    Serial.println(F("================================"));
    Serial.println(F("Titan Servo Calibrator Ready"));
    Serial.println(F("Commands: HELP for list"));
    Serial.println(F("================================"));
}

// =========================================================
// MAIN LOOP
// =========================================================

void loop()
{
    while(Serial.available())
    {
        char c = Serial.read();
        if(c == '\n' || c == '\r')
        {
            serialBuffer[serialIndex] = '\0';
            processCommand(serialBuffer);
            serialIndex = 0;
        }
        else
        {
            if(serialIndex < 39)
            {
                serialBuffer[serialIndex++] = c;
            }
        }
    }
}

// =========================================================
// COMMAND PARSER
// =========================================================

void processCommand(char *cmd)
{
    // SERVO,<channel>,<angle>
    if(strncmp(cmd, "SERVO", 5) == 0)
    {
        int ch, angle;
        if(sscanf(cmd, "SERVO,%d,%d", &ch, &angle) == 2)
        {
            moveServo(ch, angle);
            Serial.print(F("OK "));
            Serial.print(ch);
            Serial.print(F(" "));
            Serial.println(angle);
        }
        else
        {
            Serial.println(F("ERROR: Invalid SERVO command"));
        }
        return;
    }

    // ALL,<angle>
    if(strncmp(cmd, "ALL", 3) == 0)
    {
        int angle;
        if(sscanf(cmd, "ALL,%d", &angle) == 1)
        {
            moveAll(angle);
            Serial.println(F("ALL OK"));
        }
        return;
    }

    // STATUS
    if(strcmp(cmd, "STATUS") == 0)
    {
        printStatus();
        return;
    }

    // RELEASE
    if(strcmp(cmd, "RELEASE") == 0)
    {
        releaseAll();
        Serial.println(F("Released"));
        return;
    }

    // SAVE
    if(strcmp(cmd, "SAVE") == 0)
    {
        if(saveCurrentPositions())
        {
            Serial.println(F("✅ Current positions saved to EEPROM"));
        }
        else
        {
            Serial.println(F("❌ Failed to save positions"));
        }
        return;
    }

    // LOAD
    if(strcmp(cmd, "LOAD") == 0)
    {
        if(loadDefaults())
        {
            Serial.println(F("✅ Defaults loaded from EEPROM"));
            for(int i=0; i<16; i++)
            {
                servoAngle[i] = getDefaultAngle(i);
                moveServo(i, servoAngle[i]);
            }
        }
        else
        {
            Serial.println(F("❌ Failed to load defaults"));
        }
        return;
    }

    // SET_DEFAULT
    if(strcmp(cmd, "SET_DEFAULT") == 0)
    {
        if(saveDefaults(servoAngle))
        {
            Serial.println(F("⭐ Current positions set as NEW DEFAULT!"));
            Serial.println(F("✅ Defaults saved to EEPROM"));
        }
        else
        {
            Serial.println(F("❌ Failed to save defaults"));
        }
        return;
    }

    // RESET_DEFAULT
    if(strcmp(cmd, "RESET_DEFAULT") == 0)
    {
        if(saveDefaults(FACTORY_DEFAULTS))
        {
            Serial.println(F("↺ Reset to factory defaults (90°)"));
            for(int i=0; i<16; i++)
            {
                servoAngle[i] = getDefaultAngle(i);
                moveServo(i, servoAngle[i]);
            }
        }
        else
        {
            Serial.println(F("❌ Failed to reset defaults"));
        }
        return;
    }

    // PING
    if(strcmp(cmd, "PING") == 0)
    {
        Serial.println(F("PONG"));
        return;
    }

    // HELP
    if(strcmp(cmd, "HELP") == 0)
    {
        printHelp();
        return;
    }

    Serial.println(F("Unknown"));
}

// =========================================================
// SERVO CONTROL
// =========================================================

void moveServo(uint8_t channel, int angle)
{
    if(channel > 15) return;
    angle = constrain(angle, 0, 180);
    servoAngle[channel] = angle;
    uint16_t pulse = map(angle, 0, 180, SERVOMIN, SERVOMAX);
    pwm.setPWM(channel, 0, pulse);
}

void moveAll(int angle)
{
    angle = constrain(angle, 0, 180);
    for(int i=0; i<16; i++)
    {
        moveServo(i, angle);
    }
}

void releaseAll()
{
    for(int i=0; i<16; i++)
    {
        pwm.setPWM(i, 0, 0);
    }
}

// =========================================================
// EEPROM - DEFAULT MANAGEMENT
// =========================================================

bool saveDefaults(const int* angles)
{
    uint16_t magic = 0xABCD;
    EEPROM.put(EEPROM_MAGIC_ADDR, magic);
    
    for(int i=0; i<16; i++)
    {
        EEPROM.put(EEPROM_DEFAULT_ADDR + (i * 2), angles[i]);
    }
    
    return loadDefaults();
}

bool loadDefaults()
{
    uint16_t magic;
    EEPROM.get(EEPROM_MAGIC_ADDR, magic);
    
    if(magic != 0xABCD)
    {
        return false;
    }
    
    return true;
}

int getDefaultAngle(int channel)
{
    if(channel < 0 || channel > 15) return 90;
    
    uint16_t magic;
    EEPROM.get(EEPROM_MAGIC_ADDR, magic);
    
    if(magic != 0xABCD)
    {
        return 90;
    }
    
    int val;
    EEPROM.get(EEPROM_DEFAULT_ADDR + (channel * 2), val);
    
    if(val < 0 || val > 180)
    {
        return 90;
    }
    
    return val;
}

bool saveCurrentPositions()
{
    return saveDefaults(servoAngle);
}

// =========================================================
// PRINT FUNCTIONS
// =========================================================

void printStatus()
{
    Serial.println(F("----------------------"));
    Serial.println(F("Current Servo Positions:"));
    for(int i=0; i<16; i++)
    {
        Serial.print(F("CH"));
        Serial.print(i);
        Serial.print(F(": "));
        Serial.print(servoAngle[i]);
        Serial.print(F("°"));
        if((i+1) % 4 == 0) Serial.println();
        else Serial.print(F(" | "));
    }
    Serial.println(F(""));
    Serial.println(F("Default Positions:"));
    for(int i=0; i<16; i++)
    {
        Serial.print(F("CH"));
        Serial.print(i);
        Serial.print(F(": "));
        Serial.print(getDefaultAngle(i));
        Serial.print(F("°"));
        if((i+1) % 4 == 0) Serial.println();
        else Serial.print(F(" | "));
    }
    Serial.println(F("----------------------"));
}

void printHelp()
{
    Serial.println(F(""));
    Serial.println(F("=== TITAN Mk-II Commands ==="));
    Serial.println(F("  SERVO,<ch>,<angle>  - Move servo (0-15, 0-180)"));
    Serial.println(F("  ALL,<angle>          - Move all servos"));
    Serial.println(F("  STATUS               - Show all positions"));
    Serial.println(F("  RELEASE              - Release all servos"));
    Serial.println(F(""));
    Serial.println(F("  SAVE                 - Save current positions"));
    Serial.println(F("  LOAD                 - Load saved positions"));
    Serial.println(F(""));
    Serial.println(F("  SET_DEFAULT          - Set current as NEW DEFAULT!"));
    Serial.println(F("  RESET_DEFAULT        - Reset to factory defaults (90°)"));
    Serial.println(F(""));
    Serial.println(F("  PING                 - Test connection"));
    Serial.println(F("  HELP                 - Show this"));
    Serial.println(F("================================"));
    Serial.println(F(""));
}
