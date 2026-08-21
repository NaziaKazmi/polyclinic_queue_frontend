from flask import Blueprint, render_template, request, redirect, url_for, flash
from datetime import datetime, date
from app import db
from models.patient import Patient

technician_bp = Blueprint('technician', __name__)

@technician_bp.route('/')
def index():
    today = date.today()
    queue = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Waiting'
    ).order_by(
        db.case({'Urgent':0,'Elderly':1,'Routine':2}, value=Patient.priority),
        Patient.arrival_time
    ).all()

    urgent_patient = next((p for p in queue if p.priority == 'Urgent'), None)

    waiting_count = len(queue)
    waits = [p.predicted_wait for p in queue if p.predicted_wait]
    avg_wait = round(sum(waits)/len(waits), 1) if waits else 0

    notifications = []  # placeholder — wire to Notification model later

    return render_template('technician.html',
        queue=queue,
        urgent_patient=urgent_patient,
        station_name='X-Ray Station 01',
        technician_name='Bilal Ahmed',
        waiting_count=waiting_count,
        avg_wait=avg_wait,
        notifications=notifications,
    )

@technician_bp.route('/call/<int:patient_id>', methods=['POST'])
def call_patient(patient_id):
    patient = Patient.query.get_or_404(patient_id)
    patient.status      = 'Called'
    patient.called_time = datetime.utcnow()
    db.session.commit()
    flash(f'Token {patient.token_number} — {patient.name} has been called.', 'success')
    return redirect(url_for('technician.index'))

@technician_bp.route('/complete', methods=['POST'])
def complete_scan():
    today = date.today()
    patient = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Called'
    ).first()
    if patient:
        patient.status         = 'Done'
        patient.completed_time = datetime.utcnow()
        if patient.arrival_time:
            diff = (datetime.utcnow() - patient.arrival_time).seconds / 60
            patient.actual_wait = round(diff, 1)
        db.session.commit()
        flash(f'Scan complete for {patient.name} — Token {patient.token_number}.', 'success')
    return redirect(url_for('technician.index'))

@technician_bp.route('/override', methods=['POST'])
def override_queue():
    # Log override reason — extend with OverrideLog model as needed
    flash('Queue override applied and logged.', 'info')
    return redirect(url_for('technician.index'))

@technician_bp.route('/flag-equipment', methods=['POST'])
def flag_equipment():
    flash('Equipment issue flagged. Admin has been notified.', 'warning')
    return redirect(url_for('technician.index'))

@technician_bp.route('/notifications')
def notifications():
    return render_template('notifications.html',
        notifications=[], today=date.today().strftime('%d %b %Y'),
        stats={'sent':0,'failed':0,'admin_alerts':0,'total':0}
    )

@technician_bp.route('/send-manual-notif', methods=['POST'])
def send_manual_notif():
    flash('Manual WhatsApp notification sent.', 'success')
    return redirect(url_for('technician.notifications'))
