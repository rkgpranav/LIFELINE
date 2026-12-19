# LIFELINE – Smart Disaster Infrastructure Dependency Analyzer

**A smart infrastructure dependency analysis and disaster recovery decision-support prototype.**

## Overview

LIFELINE is a web-based platform designed to analyze dependencies between critical infrastructure facilities and demonstrate how failures can spread across interconnected systems.

It helps users simulate infrastructure disruptions, identify affected facilities, understand critical dependencies, and explore possible recovery sequences.

## Key Features

- Infrastructure Dependency Network covering 15 facilities.
- Single and multiple infrastructure failure simulation.
- Cascading impact analysis.
- Criticality ranking of infrastructure facilities.
- Backup Shield Mode to demonstrate protection against cascading impacts.
- Suggested infrastructure recovery sequencing.
- Predefined disaster scenarios.
- JSON and Markdown situation report exports.

## Technologies Used

**Frontend**
- HTML
- CSS
- JavaScript

**Backend**
- Python
- Flask
- Flask-CORS
- NetworkX

## Project Structure

```text
LIFELINE/
├── Backend/
│   ├── app.py
│   └── simulator.py
├── Frontend/
│   ├── index.html
│   ├── script.js
│   └── style.css
└── .gitignore
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/rkgpranav/LIFELINE.git
cd LIFELINE
```

### 2. Install dependencies

```bash
pip install flask flask-cors networkx
```

### 3. Start the backend

```bash
cd Backend
python app.py
```

Backend URL: `http://127.0.0.1:5000`

### 4. Launch the frontend

Open `Frontend/index.html` using VS Code Live Server.

## Target Users

- Disaster management teams
- Critical infrastructure operators
- Emergency response planners
- Infrastructure researchers
- Urban planning authorities

## Real-World Impact

LIFELINE demonstrates how infrastructure dependency modelling can help decision-makers understand cascading failures and explore recovery priorities.

The current version is a prototype using a predefined infrastructure network. Real-world deployment would require verified infrastructure data and domain-expert validation.

## Future Scope

- GIS-based infrastructure mapping.
- Real-time sensor and weather data integration.
- Larger infrastructure dependency networks.
- Advanced disaster prediction.
- Collaborative emergency response dashboards.
- Resource-aware recovery planning.

## Project Details

- **Project:** LIFELINE
- **Hackathon:** DECODEP HACKDAY 2.0
- **Category:** Smart Disaster Management
- **Repository:** https://github.com/rkgpranav/LIFELINE

---

*Building smarter and more resilient infrastructure through dependency analysis.*