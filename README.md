# 🤖 Servo-Calibrator

A web-based servo calibration and control tool for Arduino robots.

This project provides an easy interface to calibrate servo motors, save servo offsets, and communicate with an Arduino using Serial communication. It is designed for robotics projects such as robotic arms, quadruped robots, humanoids, and other multi-servo systems.

---

## ✨ Features

- 🎯 Real-time servo angle control
- 🔧 Servo calibration and offset adjustment
- 💾 Save calibration settings
- 🌐 Web-based user interface
- 🔌 Serial communication with Arduino
- 🐍 Python web server
- 🤖 Supports multi-servo robots

---

## 📂 Project Structure

```
Servo-Calibrator/
│
├── Arduino/
│   ├── ServoCalibrator.ino
│   ├── Config.h
│   ├── Robot.cpp
│   ├── Robot.h
│   ├── RobotSettings.cpp
│   ├── RobotSettings.h
│   ├── ServoManager.cpp
│   ├── ServoManager.h
│   ├── SerialProtocol.cpp
│   ├── SerialProtocol.h
│   └── ...
│
├── Python/
│   ├── web_server.py
│   ├── requirements.txt
│   └── ...
│
├── docs/
│
├── tests/
│
├── index.html
├── style.css
├── script.js
├── run.sh
├── LICENSE
└── README.md
```

---

## 🛠 Requirements

### Hardware

- Arduino Uno / Nano / Mega
- Servo Motors
- USB Cable

### Software

- Arduino IDE
- Python 3.10+
- Modern Web Browser

---

## 📦 Installation

Clone the repository

```bash
git clone https://github.com/shreekamesh/Servo-Calibrator.git
```

Open the project

```bash
cd Servo-Calibrator
```

Install Python packages

```bash
pip install -r Python/requirements.txt
```

Run the server

```bash
python Python/web_server.py
```

or

```bash
./run.sh
```

---

## 🚀 Usage

1. Upload the Arduino sketch to your board.
2. Connect the Arduino via USB.
3. Start the Python server.
4. Open the web interface.
5. Select the correct COM port.
6. Calibrate servo positions.
7. Save the calibration settings.

---

## 📁 Technologies Used

- Arduino C++
- Python
- HTML5
- CSS3
- JavaScript
- Web Serial Communication

---

## 🎯 Applications

- Robotic Arm
- Quadruped Robot
- Hexapod Robot
- Humanoid Robot
- DIY Robotics
- Servo Testing

---

## 📄 License

This project is licensed under the MIT License.

---

## 👨‍💻 Author

**Thunar**

GitHub: https://github.com/shreekamesh

---

⭐ If you like this project, don't forget to star the repository!
