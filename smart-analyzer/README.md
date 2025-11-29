# Smart Task Analyzer

A mini-application that intelligently scores and prioritizes tasks based on multiple factors.

## Features

- **Intelligent Task Scoring**: Considers urgency, importance, effort, and dependencies
- **Multiple Sorting Strategies**:
  - Smart Balance: Balanced weighting of all factors
  - Fastest Wins: Prioritizes low-effort tasks
  - High Impact: Prioritizes importance
  - Deadline Driven: Prioritizes based on due dates
- **Dependency Detection**: Detects and prevents circular dependencies
- **REST API**: Django REST Framework backend
- **Responsive Frontend**: HTML/CSS/JavaScript interface

## Setup

### Backend

1. Navigate to the backend directory:
   ```bash
   cd smart-analyzer/backend
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Run migrations (though no DB is used):
   ```bash
   python manage.py migrate
   ```

4. Start the server:
   ```bash
   python manage.py runserver
   ```

The API will be available at `http://localhost:8000/api/`

### Frontend

Simply open `smart-analyzer/frontend/index.html` in your web browser.

## API Endpoints

- `POST /api/tasks/analyze/`: Analyze a list of tasks and return sorted by priority
- `GET /api/tasks/suggest/`: Get top 3 task suggestions

## Usage

1. Add tasks individually using the form or paste JSON array
2. Select a sorting strategy
3. Click "Analyze Tasks" to see prioritized list
4. Click "Get Suggestions" for top recommendations

## Algorithm

The scoring algorithm balances:
- **Urgency**: Based on due date proximity (past due = highest priority)
- **Importance**: User-provided rating (1-10)
- **Effort**: Estimated hours (lower effort = higher priority for quick wins)
- **Dependencies**: Tasks that others depend on get higher priority
