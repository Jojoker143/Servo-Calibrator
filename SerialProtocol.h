#ifndef SERIAL_PROTOCOL_H
#define SERIAL_PROTOCOL_H

#include "Config.h"
#include "Robot.h"
#include <Arduino.h>

class SerialProtocol {
private:
    Robot* robot;
    bool initialized;
    String commandBuffer;
    bool commandReady;
    unsigned long lastCommandTime;
    
    void processCommand(const String& cmd);
    void handleMove(const String& args);
    void handlePose(const String& args);
    void handleSave(const String& args);
    void handleLoad(const String& args);
    void handleStatus(const String& args);
    void sendResponse(const String& response);
    void sendError(const String& error);
    
public:
    SerialProtocol();
    ~SerialProtocol();
    
    bool begin(Robot* robotInstance);
    void update();
    bool sendCommand(const String& command);
    bool isCommandReady() const { return commandReady; }
    void clearCommand() { commandReady = false; commandBuffer = ""; }
    bool isInitialized() const { return initialized; }
    void printHelp();
};

#endif
