#include "SerialProtocol.h"

SerialProtocol::SerialProtocol() : initialized(false), commandReady(false), lastCommandTime(0) {}

SerialProtocol::~SerialProtocol() {}

bool SerialProtocol::begin(Robot* robotInstance) {
    if (!robotInstance) return false;
    robot = robotInstance;
    initialized = true;
    commandBuffer.reserve(64);
    
    Serial.println(F("=== Titan Mk-II Robot Protocol ==="));
    Serial.println(F("Firmware Version: " FIRMWARE_VERSION));
    Serial.println(F("Type HELP for available commands"));
    Serial.println(F("==================================="));
    return true;
}

void SerialProtocol::update() {
    if (!initialized) return;
    
    while (Serial.available() > 0) {
        char c = Serial.read();
        if (c == '\n' || c == '\r') {
            if (commandBuffer.length() > 0) {
                processCommand(commandBuffer);
                commandBuffer = "";
            }
        } else if (c == '\b') {
            if (commandBuffer.length() > 0) {
                commandBuffer.remove(commandBuffer.length() - 1);
            }
        } else {
            commandBuffer += c;
        }
    }
}

void SerialProtocol::processCommand(const String& cmd) {
    if (!initialized || !robot) return;
    lastCommandTime = millis();
    String command = cmd;
    command.trim();
    if (command.length() == 0) return;
    
    int spaceIndex = command.indexOf(' ');
    String cmdName = (spaceIndex == -1) ? command : command.substring(0, spaceIndex);
    String args = (spaceIndex == -1) ? "" : command.substring(spaceIndex + 1);
    cmdName.toUpperCase();
    
    if (cmdName == F("HELP")) {
        printHelp();
    } else if (cmdName == CMD_PING) {
        sendResponse(F("PONG"));
    } else if (cmdName == CMD_MOVE) {
        handleMove(args);
    } else if (cmdName == CMD_POSE) {
        handlePose(args);
    } else if (cmdName == CMD_HOME) {
        if (robot->moveToHome()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_STAND) {
        if (robot->moveToStand()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_SIT) {
        if (robot->moveToSit()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_WALK) {
        if (robot->moveToWalk()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_BACKWALK) {
        if (robot->moveToBackWalk()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_TURN_LEFT) {
        if (robot->moveToTurnLeft()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_TURN_RIGHT) {
        if (robot->moveToTurnRight()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_SAVE) {
        if (robot->saveSettings()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_LOAD) {
        if (robot->loadSettings()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_RESET) {
        if (robot->resetSettings()) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else if (cmdName == CMD_STATUS) {
        sendResponse(robot->getStatusJSON());
    } else if (cmdName == F("SHOW")) {
        robot->printStatus();
        sendResponse(F("OK"));
    } else {
        String errorMsg = "Unknown: " + cmdName;
        sendError(errorMsg);
    }
}

void SerialProtocol::handleMove(const String& args) {
    if (args.length() == 0) {
        sendError(F("Missing args"));
        return;
    }
    
    int startPos = 0;
    while (startPos < args.length()) {
        int commaPos = args.indexOf(',', startPos);
        String pair = (commaPos == -1) ? args.substring(startPos) : args.substring(startPos, commaPos);
        startPos = (commaPos == -1) ? args.length() : commaPos + 1;
        
        int colonPos = pair.indexOf(':');
        if (colonPos == -1) {
            String errorMsg = "Invalid: " + pair;
            sendError(errorMsg);
            continue;
        }
        
        int channel = pair.substring(0, colonPos).toInt();
        int angle = pair.substring(colonPos + 1).toInt();
        
        if (channel >= 0 && channel < 16) {
            if (robot->setServoAngle(channel, angle)) {
                // Fast response - no confirmation for every move
            } else {
                String errorMsg = "Failed: " + String(channel);
                sendError(errorMsg);
            }
        } else {
            String errorMsg = "Invalid: " + String(channel);
            sendError(errorMsg);
        }
    }
}

void SerialProtocol::handlePose(const String& args) {
    if (args.length() == 0) {
        sendError(F("Missing args"));
        return;
    }
    
    int angles[8];
    int count = 0;
    int startPos = 0;
    
    while (startPos < args.length() && count < 8) {
        int commaPos = args.indexOf(',', startPos);
        String token = (commaPos == -1) ? args.substring(startPos) : args.substring(startPos, commaPos);
        startPos = (commaPos == -1) ? args.length() : commaPos + 1;
        angles[count++] = token.toInt();
    }
    
    if (count == 8) {
        if (robot->executePose(angles, count)) {
            sendResponse(F("OK"));
        } else {
            sendError(F("FAIL"));
        }
    } else {
        String errorMsg = "Expected 8, got " + String(count);
        sendError(errorMsg);
    }
}

void SerialProtocol::sendResponse(const String& response) {
    Serial.print(F("RESP:"));
    Serial.println(response);
}

void SerialProtocol::sendError(const String& error) {
    Serial.print(F("ERR:"));
    Serial.println(error);
}

bool SerialProtocol::sendCommand(const String& command) {
    if (!initialized) return false;
    processCommand(command);
    return true;
}

void SerialProtocol::printHelp() {
    Serial.println(F("=== Commands ==="));
    Serial.println(F("PING, MOVE ch:angle, POSE a1..a8"));
    Serial.println(F("HOME, STAND, SIT, WALK, BACKWALK"));
    Serial.println(F("TURNLEFT, TURNRIGHT, SAVE, LOAD"));
    Serial.println(F("RESET, STATUS, SHOW, HELP"));
    Serial.println(F("==================================="));
}
