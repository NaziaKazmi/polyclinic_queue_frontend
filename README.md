# Polyclinic Radiology Queue Management System — Frontend

FYP Project — COMSATS University Islamabad, BS Business Data Analytics
**Team:** Syeda Nazia Kazmi (Frontend & UI/UX),Shehzad Aman (Backend & Database), Rabail Asif (AI/ML & Testing)
**Supervisor:** Dr. Riffat Abbas Rizvi

An AI-based queue management system for the Radiology Department of Federal Government Polyclinic Hospital, Islamabad. This repo contains the **frontend** — patient registration, live queue display, and the admin dashboard — built with Flask and MySQL for local development, and designed to connect to the team's backend APIs.

## What's in this repo (Frontend scope)
- Patient registration & token generation UI
- Priority queue / live queue display for patients
- Admin dashboard (equipment status, staff tracking, queue overview)
- Responsive HTML/CSS pages (Jinja templates)

## Tech Stack
- Python / Flask
- MySQL (via SQLAlchemy + PyMySQL) — used for local frontend development/testing
- HTML/CSS (Jinja templates)

## Prerequisites
Before starting, make sure you have installed:
- [Python 3.12+](https://www.python.org/downloads/)
- [MySQL Server 8.x](https://dev.mysql.com/downloads/installer/) (MySQL Installer for Windows)
- [Git](https://git-scm.com/downloads)
- A code editor (VS Code recommended)

## Setup Instructions

### 1. Clone the repository
```
git clone <repo-url>
cd polyclinic_queue_frontend
```

### 2. Create and activate a virtual environment
```
python -m venv venv
.\venv\Scripts\activate
```
You should see `(venv)` appear at the start of your terminal line, that confirms it's active.

### 3. Install dependencies
```
pip install -r polyclinic_queue/requirements.txt
```

### 4. Set up MySQL

**a) Install MySQL Server** (if not already installed) using MySQL Installer, and set a root password during the "Accounts and Roles" step. Remember this password — you'll need it in step 5.

**b) Create the database.** Open a terminal and log into MySQL:
```
mysql -u root -p
```
Enter your root password when prompted, then run:
```sql
CREATE DATABASE polyclinic_db;
```
Type `exit` to leave MySQL once you see `Query OK`.

### 5. Configure the app
This repo includes a `config.example.py` file inside the `polyclinic_queue` folder as a template. Copy it and rename the copy to `config.py` (this actual file is excluded from the repo since it holds a password). Then open `config.py` and replace `YOUR_MYSQL_PASSWORD` with your actual root password from step 4.

> If your MySQL root password has special characters (`@`, `#`, `%`, etc.), they need to be URL-encoded in the connection string, or the app won't connect.

### 6. Run the app
```
cd polyclinic_queue
python run.py
```
The terminal will show something like `Running on http://127.0.0.1:5000`. Open that address in your browser to view the app. The first run automatically creates all database tables — no manual table setup needed.

## Notes
- `config.py` is excluded from this repo (contains local DB credentials) — copy `config.example.py` and fill in your own, as described in step 5.
- Backend integration (real APIs, authentication, AI predictions) is being handled by the backend and AI/ML teammates in separate repos.