from datetime import datetime
from typing import List, Dict, Tuple
from collections import defaultdict, deque
import math

from .models import Task

def detect_cycles(tasks: List[Task]) -> List[List[str]]:
    """Detect circular dependencies and return list of cycles."""
    graph = {task.id: task.dependencies for task in tasks}
    visited = set()
    rec_stack = set()
    cycles = []

    def dfs(node, path):
        visited.add(node)
        rec_stack.add(node)
        path.append(node)

        for dep in graph.get(node, []):
            if dep not in visited:
                if dfs(dep, path):
                    return True
            elif dep in rec_stack:
                # Cycle found
                cycle_start = path.index(dep)
                cycles.append(path[cycle_start:] + [dep])
                return True

        path.pop()
        rec_stack.remove(node)
        return False

    for task in tasks:
        if task.id not in visited:
            dfs(task.id, [])

    return cycles

def calculate_dependency_bonus(tasks: List[Task]) -> Dict[str, int]:
    """Calculate how many tasks depend on each task."""
    depends_on = defaultdict(int)
    for task in tasks:
        for dep in task.dependencies:
            depends_on[dep] += 1
    return depends_on

def calculate_score(task: Task, strategy: str = 'smart_balance', dependency_bonus: Dict[str, int] = None) -> Tuple[float, str]:
    """Calculate priority score for a task based on strategy."""
    if dependency_bonus is None:
        dependency_bonus = {}

    # Base scores
    urgency_score = calculate_urgency_score(task)
    importance_score = task.importance * 10  # 0-100
    effort_score = max(0, (10 - task.estimated_hours) / 10 * 100)  # Lower effort = higher score
    dependency_score = dependency_bonus.get(task.id, 0) * 20  # Each dependent task adds 20 points

    # Weights based on strategy
    weights = {
        'smart_balance': {'urgency': 0.3, 'importance': 0.3, 'effort': 0.2, 'dependency': 0.2},
        'fastest_wins': {'urgency': 0.1, 'importance': 0.2, 'effort': 0.6, 'dependency': 0.1},
        'high_impact': {'urgency': 0.1, 'importance': 0.7, 'effort': 0.1, 'dependency': 0.1},
        'deadline_driven': {'urgency': 0.7, 'importance': 0.1, 'effort': 0.1, 'dependency': 0.1},
    }

    w = weights.get(strategy, weights['smart_balance'])

    score = (
        urgency_score * w['urgency'] +
        importance_score * w['importance'] +
        effort_score * w['effort'] +
        dependency_score * w['dependency']
    )

    # Explanation
    explanations = []
    if urgency_score > 80:
        explanations.append("highly urgent")
    elif urgency_score > 50:
        explanations.append("moderately urgent")
    if importance_score > 70:
        explanations.append("very important")
    if effort_score > 70:
        explanations.append("quick to complete")
    if dependency_score > 0:
        explanations.append(f"blocks {dependency_bonus[task.id]} other task(s)")

    explanation = ", ".join(explanations) if explanations else "balanced priority"

    return score, explanation

def calculate_urgency_score(task: Task) -> float:
    """Calculate urgency score 0-100."""
    if task.is_past_due():
        return 100.0

    days = task.days_until_due()
    if days is None:
        return 50.0  # Default if invalid date

    if days <= 0:
        return 100.0
    elif days <= 1:
        return 90.0
    elif days <= 3:
        return 80.0
    elif days <= 7:
        return 70.0
    elif days <= 14:
        return 60.0
    elif days <= 30:
        return 50.0
    else:
        return max(10.0, 100.0 / (days / 30 + 1))

def score_and_sort_tasks(tasks: List[Task], strategy: str = 'smart_balance') -> List[Task]:
    """Score tasks and sort by priority."""
    cycles = detect_cycles(tasks)
    if cycles:
        # For now, just proceed, but in real app, handle cycles
        pass

    dependency_bonus = calculate_dependency_bonus(tasks)

    for task in tasks:
        task.score, task.explanation = calculate_score(task, strategy, dependency_bonus)

    # Sort by score descending
    tasks.sort(key=lambda t: t.score, reverse=True)
    return tasks

def get_top_suggestions(tasks: List[Task], strategy: str = 'smart_balance', top_n: int = 3) -> List[Dict]:
    """Get top N task suggestions with explanations."""
    scored_tasks = score_and_sort_tasks(tasks, strategy)
    suggestions = []
    for task in scored_tasks[:top_n]:
        suggestions.append({
            'id': task.id,
            'title': task.title,
            'score': round(task.score, 2),
            'explanation': task.explanation
        })
    return suggestions