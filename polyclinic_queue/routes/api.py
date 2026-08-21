from flask import Blueprint, jsonify
from datetime import date
from app import db
from models.patient import Patient

api_bp = Blueprint('api', __name__)

@api_bp.route('/queue-status')
def queue_status():
    """Returns live queue data as JSON — called by frontend every 30s."""
    today = date.today()
    queue = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Waiting'
    ).order_by(
        db.case({'Urgent':0,'Elderly':1,'Routine':2}, value=Patient.priority),
        Patient.arrival_time
    ).all()

    current = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Called'
    ).first()

    return jsonify({
        'queue':   [p.to_dict() for p in queue],
        'current': current.to_dict() if current else None,
        'counts': {
            'waiting':  len(queue),
            'priority': sum(1 for p in queue if p.priority in ('Urgent','Elderly')),
        }
    })

@api_bp.route('/stats')
def stats():
    today = date.today()
    qs    = Patient.query.filter(db.func.date(Patient.arrival_time) == today)
    return jsonify({
        'total':    qs.count(),
        'waiting':  qs.filter_by(status='Waiting').count(),
        'called':   qs.filter_by(status='Called').count(),
        'done':     qs.filter_by(status='Done').count(),
        'priority': qs.filter(Patient.priority.in_(['Urgent','Elderly']),
                              Patient.status=='Waiting').count(),
    })
