#!/bin/bash

# =========================================================
# TITAN Mk-II Spider Robot - Launch Script
# =========================================================

# Colors for terminal output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
WHITE='\033[1;37m'
NC='\033[0m' # No Color

# Project paths
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ARDUINO_DIR="$PROJECT_ROOT/Arduino/ServoCalibrator"
PYTHON_DIR="$PROJECT_ROOT/Python"
VENV_DIR="$PROJECT_ROOT/venv"

# =========================================================
# Helper Functions
# =========================================================

print_banner() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║   ████████╗██╗████████╗ █████╗ ███╗   ██╗                  ║"
    echo "║   ╚══██╔══╝██║╚══██╔══╝██╔══██╗████╗  ██║                  ║"
    echo "║      ██║   ██║   ██║   ███████║██╔██╗ ██║                  ║"
    echo "║      ██║   ██║   ██║   ██╔══██║██║╚██╗██║                  ║"
    echo "║      ██║   ██║   ██║   ██║  ██║██║ ╚████║                  ║"
    echo "║      ╚═╝   ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝                  ║"
    echo "║                                                              ║"
    echo "║   ███╗   ███╗██╗  ██╗    - ██╗   ██╗                      ║"
    echo "║   ████╗ ████║██║ ██╔╝    - ██║   ██║                      ║"
    echo "║   ██╔████╔██║█████╔╝     - ██║   ██║                      ║"
    echo "║   ██║╚██╔╝██║██╔═██╗     - ╚██╗ ██╔╝                      ║"
    echo "║   ██║ ╚═╝ ██║██║  ██╗    -  ╚████╔╝                       ║"
    echo "║   ╚═╝     ╚═╝╚═╝  ╚═╝    -   ╚═══╝                        ║"
    echo "║                                                              ║"
    echo "║   Spider Robot Control System v2.0                          ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_header() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${WHITE}  $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${CYAN}ℹ️  $1${NC}"
}

check_command() {
    if ! command -v $1 &> /dev/null; then
        print_error "$1 is not installed"
        return 1
    else
        print_success "$1 is installed"
        return 0
    fi
}

# =========================================================
# Core Functions
# =========================================================

check_dependencies() {
    print_header "Checking Dependencies"
    
    # Check Python
    if ! check_command python3; then
        print_error "Python3 is required. Please install Python3"
        return 1
    fi
    
    # Check pip
    if ! check_command pip3; then
        print_error "pip3 is required. Please install pip3"
        return 1
    fi
    
    # Check Arduino CLI (optional)
    if command -v arduino-cli &> /dev/null; then
        print_success "arduino-cli is installed"
    else
        print_warning "arduino-cli not found (optional, only needed for compiling from command line)"
        print_info "You can still upload using Arduino IDE"
    fi
    
    # Check if Arduino IDE is available (optional)
    if command -v arduino &> /dev/null; then
        print_success "Arduino IDE is installed"
    else
        print_info "Arduino IDE not found in PATH (optional)"
    fi
    
    return 0
}

setup_venv() {
    print_header "Setting up Python Virtual Environment"
    
    if [ -d "$VENV_DIR" ]; then
        print_warning "Virtual environment already exists"
        read -p "Do you want to recreate it? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            print_info "Removing existing virtual environment..."
            rm -rf "$VENV_DIR"
        else
            print_info "Using existing virtual environment"
            return 0
        fi
    fi
    
    print_info "Creating virtual environment..."
    python3 -m venv "$VENV_DIR"
    
    if [ $? -ne 0 ]; then
        print_error "Failed to create virtual environment"
        return 1
    fi
    
    print_success "Virtual environment created"
    
    # Activate and install dependencies
    source "$VENV_DIR/bin/activate"
    
    print_info "Installing Python dependencies..."
    if [ -f "$PROJECT_ROOT/requirements.txt" ]; then
        pip install --upgrade pip
        pip install -r "$PROJECT_ROOT/requirements.txt"
        
        if [ $? -ne 0 ]; then
            print_error "Failed to install dependencies"
            deactivate
            return 1
        fi
    else
        print_error "requirements.txt not found"
        deactivate
        return 1
    fi
    
    deactivate
    print_success "Dependencies installed successfully"
    return 0
}

compile_arduino() {
    print_header "Compiling Arduino Firmware"
    
    # Check if Arduino CLI is available
    if ! command -v arduino-cli &> /dev/null; then
        print_warning "arduino-cli not found. Please compile and upload using Arduino IDE"
        print_info "Open $ARDUINO_DIR/ServoCalibrator.ino in Arduino IDE"
        return 0
    fi
    
    # Check if the Arduino file exists
    if [ ! -f "$ARDUINO_DIR/ServoCalibrator.ino" ]; then
        print_error "ServoCalibrator.ino not found at $ARDUINO_DIR"
        return 1
    fi
    
    print_info "Compiling ServoCalibrator.ino..."
    
    # Set FQBN for Arduino UNO
    FQBN="arduino:avr:uno"
    
    # Compile
    arduino-cli compile --fqbn $FQBN "$ARDUINO_DIR"
    
    if [ $? -ne 0 ]; then
        print_error "Compilation failed"
        return 1
    fi
    
    print_success "Compilation successful"
    return 0
}

upload_arduino() {
    print_header "Uploading Arduino Firmware"
    
    # Check if Arduino CLI is available
    if ! command -v arduino-cli &> /dev/null; then
        print_warning "arduino-cli not found. Please upload using Arduino IDE"
        print_info "Open $ARDUINO_DIR/ServoCalibrator.ino in Arduino IDE and upload"
        return 0
    fi
    
    # Detect port
    print_info "Detecting Arduino port..."
    PORT=$(arduino-cli board list | grep -E "arduino|ttyUSB|COM" | head -1 | awk '{print $1}')
    
    if [ -z "$PORT" ]; then
        print_error "No Arduino board detected. Please connect your Arduino and try again"
        print_info "You can also upload using Arduino IDE"
        return 1
    fi
    
    print_success "Found Arduino at $PORT"
    
    FQBN="arduino:avr:uno"
    print_info "Uploading to $PORT..."
    
    arduino-cli upload -p "$PORT" --fqbn $FQBN "$ARDUINO_DIR"
    
    if [ $? -ne 0 ]; then
        print_error "Upload failed"
        return 1
    fi
    
    print_success "Upload successful!"
    return 0
}

start_web_server() {
    print_header "Starting Web Server"
    
    # Activate virtual environment
    if [ ! -d "$VENV_DIR" ]; then
        print_error "Virtual environment not found. Run setup first"
        return 1
    fi
    
    source "$VENV_DIR/bin/activate"
    
    # Check if Python web server exists
    if [ ! -f "$PYTHON_DIR/web_server.py" ]; then
        print_error "web_server.py not found in $PYTHON_DIR"
        deactivate
        return 1
    fi
    
    print_info "Starting Flask web server..."
    print_info "Dashboard will be available at http://localhost:5000"
    print_info "Press Ctrl+C to stop the server"
    echo
    
    cd "$PYTHON_DIR"
    python web_server.py
    
    # This will block until the server is stopped
    cd "$PROJECT_ROOT"
    deactivate
}

open_dashboard() {
    print_header "Opening Dashboard"
    
    # Wait for server to start
    print_info "Waiting for server to start..."
    sleep 2
    
    # Detect OS and open browser
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        xdg-open "http://localhost:5000" 2>/dev/null || print_warning "Could not open browser automatically"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        open "http://localhost:5000" 2>/dev/null || print_warning "Could not open browser automatically"
    elif [[ "$OSTYPE" == "cygwin" ]] || [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
        start "http://localhost:5000" 2>/dev/null || print_warning "Could not open browser automatically"
    else
        print_info "Please open http://localhost:5000 in your browser"
    fi
}

show_help() {
    echo -e "${WHITE}"
    echo "Usage: ./run.sh [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  ${GREEN}start${NC}      - Start the web server (full setup + run)"
    echo "  ${GREEN}setup${NC}      - Setup dependencies and environment"
    echo "  ${GREEN}compile${NC}    - Compile Arduino firmware"
    echo "  ${GREEN}upload${NC}     - Upload firmware to Arduino"
    echo "  ${GREEN}run${NC}        - Run the web server only"
    echo "  ${GREEN}status${NC}     - Check system status"
    echo "  ${GREEN}clean${NC}      - Clean temporary files"
    echo "  ${GREEN}help${NC}       - Show this help"
    echo ""
    echo "Examples:"
    echo "  ${CYAN}./run.sh start${NC}    # Full start with setup"
    echo "  ${CYAN}./run.sh run${NC}      # Just run the web server"
    echo "  ${CYAN}./run.sh upload${NC}   # Upload firmware to Arduino"
    echo ""
    echo -e "${NC}"
}

show_status() {
    print_header "System Status"
    
    # Check Python
    if command -v python3 &> /dev/null; then
        PYTHON_VERSION=$(python3 --version)
        print_success "$PYTHON_VERSION"
    else
        print_error "Python3 not found"
    fi
    
    # Check virtual environment
    if [ -d "$VENV_DIR" ]; then
        print_success "Virtual environment exists at $VENV_DIR"
    else
        print_warning "Virtual environment not found"
    fi
    
    # Check Arduino firmware
    if [ -f "$ARDUINO_DIR/ServoCalibrator.ino" ]; then
        print_success "Arduino firmware found"
    else
        print_error "Arduino firmware not found"
    fi
    
    # Check web server
    if [ -f "$PYTHON_DIR/web_server.py" ]; then
        print_success "Web server found"
    else
        print_error "Web server not found"
    fi
    
    # Check serial ports
    print_info "Available serial ports:"
    if [[ "$OSTYPE" == "linux-gnu"* ]] || [[ "$OSTYPE" == "darwin"* ]]; then
        ls -l /dev/ttyUSB* /dev/ttyACM* 2>/dev/null || echo "  No serial ports found"
    elif [[ "$OSTYPE" == "cygwin" ]] || [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
        echo "  Check Device Manager for COM ports"
    fi
    
    # Check if web server is running
    if curl -s http://localhost:5000 > /dev/null 2>&1; then
        print_success "Web server is running at http://localhost:5000"
    else
        print_info "Web server is not running"
    fi
}

clean() {
    print_header "Cleaning Temporary Files"
    
    # Python cache
    print_info "Removing Python cache files..."
    find "$PROJECT_ROOT" -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null
    find "$PROJECT_ROOT" -type f -name "*.pyc" -delete 2>/dev/null
    find "$PROJECT_ROOT" -type f -name "*.pyo" -delete 2>/dev/null
    
    # Arduino build files
    print_info "Removing Arduino build files..."
    find "$ARDUINO_DIR" -type d -name "build" -exec rm -rf {} + 2>/dev/null
    
    # Log files
    print_info "Removing log files..."
    find "$PROJECT_ROOT" -type f -name "*.log" -delete 2>/dev/null
    
    print_success "Cleanup complete"
}

full_start() {
    print_banner
    
    print_info "Starting TITAN Mk-II Spider Robot System"
    
    # Check dependencies
    if ! check_dependencies; then
        print_error "Dependency check failed"
        exit 1
    fi
    
    # Setup virtual environment
    if ! setup_venv; then
        print_error "Failed to setup virtual environment"
        exit 1
    fi
    
    # Optional: Compile and upload Arduino
    print_info "Do you want to compile and upload Arduino firmware? (optional)"
    read -p "Compile and upload? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if ! compile_arduino; then
            print_warning "Compilation failed. Continuing anyway..."
        fi
        
        if ! upload_arduino; then
            print_warning "Upload failed. Continuing anyway..."
        fi
    fi
    
    # Start web server
    start_web_server
}

# =========================================================
# Main Entry Point
# =========================================================

# Make sure script is executable
chmod +x "$0"

# Parse command
case "$1" in
    start)
        full_start
        ;;
    setup)
        print_banner
        check_dependencies
        setup_venv
        ;;
    compile)
        print_banner
        check_dependencies
        compile_arduino
        ;;
    upload)
        print_banner
        upload_arduino
        ;;
    run)
        print_banner
        start_web_server
        ;;
    status)
        print_banner
        show_status
        ;;
    clean)
        clean
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        if [ -z "$1" ]; then
            # No argument, show help
            show_help
        else
            print_error "Unknown command: $1"
            echo ""
            show_help
            exit 1
        fi
        ;;
esac

exit 0
