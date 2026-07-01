from flask import Flask, render_template, request, jsonify
import serial
import serial.tools.list_ports
import threading
import time

app = Flask(__name__)

ser = None
connected = False
port_name = ""
baudrate = 115200


# ----------------------------
# Serial Connection
# ----------------------------

def connect_serial(port):
    global ser
    global connected
    global port_name

    try:
        ser = serial.Serial(port, baudrate, timeout=1)
        time.sleep(2)
        connected = True
        port_name = port
        return True
    except Exception as e:
        print(e)
        connected = False
        return False


def disconnect_serial():
    global ser
    global connected
    if ser is not None:
        ser.close()
    connected = False


def send_command(cmd):
    global ser
    if not connected:
        return
    ser.write((cmd + "\n").encode())
    time.sleep(0.05)


# ----------------------------
# Web Pages
# ----------------------------

@app.route("/")
def index():
    return render_template("index.html")


# ----------------------------
# API - Connection
# ----------------------------

@app.route("/api/ports")
def ports():
    plist = []
    for p in serial.tools.list_ports.comports():
        plist.append(p.device)
    return jsonify(plist)


@app.route("/api/connect", methods=["POST"])
def connect():
    data = request.json
    port = data["port"]
    ok = connect_serial(port)
    return jsonify({"success": ok})


@app.route("/api/disconnect", methods=["POST"])
def disconnect():
    disconnect_serial()
    return jsonify({"success": True})


@app.route("/api/status")
def status():
    return jsonify({
        "connected": connected,
        "port": port_name
    })


# ----------------------------
# API - Servo Control
# ----------------------------

@app.route("/api/servo", methods=["POST"])
def servo():
    data = request.json
    channel = int(data["channel"])
    angle = int(data["angle"])
    
    print(f"🎯 Moving Servo {channel} to {angle}°")
    
    send_command(f"SERVO,{channel},{angle}")
    return jsonify({"success": True})


@app.route("/api/all", methods=["POST"])
def allservo():
    data = request.json
    angle = int(data["angle"])
    send_command(f"ALL,{angle}")
    return jsonify({"success": True})


@app.route("/api/release", methods=["POST"])
def release():
    send_command("RELEASE")
    return jsonify({"success": True})


@app.route("/api/statuscmd", methods=["POST"])
def statuscmd():
    send_command("STATUS")
    return jsonify({"success": True})


# ----------------------------
# API - Settings
# ----------------------------

@app.route("/api/save", methods=["POST"])
def save_settings():
    send_command("SAVE")
    return jsonify({"success": True})


@app.route("/api/load", methods=["POST"])
def load_settings():
    send_command("LOAD")
    return jsonify({"success": True})


@app.route("/api/reset", methods=["POST"])
def reset_settings():
    send_command("RESET")
    return jsonify({"success": True})


# ----------------------------
# API - Default Management
# ----------------------------

@app.route("/api/set_default", methods=["POST"])
def set_default():
    send_command("SET_DEFAULT")
    return jsonify({"success": True})


@app.route("/api/reset_default", methods=["POST"])
def reset_default():
    send_command("RESET_DEFAULT")
    return jsonify({"success": True})


# ----------------------------
# Start
# ----------------------------

if __name__ == "__main__":
    print("🕷️ Titan Mk-II Web Server")
    print("📱 http://localhost:5000")
    print("⚡ Commands: SERVO, ALL, SAVE, LOAD, SET_DEFAULT, RESET_DEFAULT")
    app.run(host="0.0.0.0", port=5000, debug=True)
