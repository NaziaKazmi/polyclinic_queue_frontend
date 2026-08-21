from flask import Blueprint, render_template, request, redirect, url_for, flash
from datetime import datetime, date
from app import db
from models.patient import Patient

reception_bp = Blueprint('reception', __name__)

# ── Token generator ──────────────────────────────────────────────────────────
PREFIX = {'X-Ray': 'XR', 'Ultrasound': 'US', 'CT Scan': 'CT', 'MRI': 'MR'}

def generate_token(scan_type):
    prefix = PREFIX.get(scan_type, 'XX')
    today  = date.today()
    count  = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.scan_type == scan_type
    ).count()
    return f"{prefix}-{str(count + 1).zfill(3)}"

# ── Dummy predictor (replace with real RF model later) ──────────────────────
def predict_wait(scan_type, priority, queue_ahead):
    base = {'X-Ray': 8, 'Ultrasound': 15, 'CT Scan': 30, 'MRI': 45}
    wait = base.get(scan_type, 10) + queue_ahead * base.get(scan_type, 10) * 0.6
    if priority in ('Urgent', 'Elderly'):
        wait = min(wait, 5)
    return round(wait, 1)

# ── WhatsApp notification ────────────────────────────────────────────────────
def send_whatsapp(contact, token, scan_type, wait_min):
    try:
        from twilio.rest import Client
        from config import Config
        client = Client(Config.TWILIO_ACCOUNT_SID, Config.TWILIO_AUTH_TOKEN)
        msg = (f"Polyclinic Radiology Queue\n"
               f"Token: {token} | Scan: {scan_type}\n"
               f"Estimated wait: ~{int(wait_min)} minutes.\n"
               f"Please remain in the waiting area.")
        client.messages.create(
            from_=Config.TWILIO_WHATSAPP_FROM,
            to=f"whatsapp:+92{contact.replace('0','',1).replace('-','')}",
            body=msg
        )
    except Exception as e:
        print(f"WhatsApp error: {e}")

# ── Today's stats helper ─────────────────────────────────────────────────────
def get_today_stats():
    today = date.today()
    qs    = Patient.query.filter(db.func.date(Patient.arrival_time) == today)
    return {
        'total':    qs.count(),
        'waiting':  qs.filter_by(status='Waiting').count(),
        'priority': qs.filter(Patient.priority.in_(['Urgent','Elderly'])).count(),
        'done':     qs.filter_by(status='Done').count(),
    }

# ── Routes ───────────────────────────────────────────────────────────────────
@reception_bp.route('/', methods=['GET','POST'])
@reception_bp.route('/register', methods=['GET','POST'])
def register():
    prediction = None; token = None; scan_type = None
    contact = None; queue_ahead = 0

    if request.method == 'POST':
        name      = request.form['name']
        contact   = request.form['contact']
        referral  = request.form['referral']
        scan_type = request.form['scan_type']
        priority  = request.form['priority']

        token = generate_token(scan_type)

        # Count patients ahead in same modality queue
        today = date.today()
        queue_ahead = Patient.query.filter(
            db.func.date(Patient.arrival_time) == today,
            Patient.scan_type == scan_type,
            Patient.status == 'Waiting'
        ).count()

        # Priority patients jump ahead
        if priority in ('Urgent', 'Elderly'):
            queue_ahead = 0

        prediction = predict_wait(scan_type, priority, queue_ahead)

        patient = Patient(
            name=name, contact=contact, referral=referral,
            scan_type=scan_type, priority=priority,
            token_number=token, predicted_wait=prediction
        )
        db.session.add(patient)
        db.session.commit()

        send_whatsapp(contact, token, scan_type, prediction)
        flash(f'Patient registered. Token: {token}', 'success')

    return render_template('registration.html',
        prediction=prediction, token=token,
        scan_type=scan_type, contact=contact,
        queue_ahead=queue_ahead, stats=get_today_stats()
    )

@reception_bp.route('/queue-display')
def queue_display():
    today    = date.today()
    # Priority patients first, then FIFO
    queue = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Waiting'
    ).order_by(
        db.case({'Urgent':0,'Elderly':1,'Routine':2}, value=Patient.priority),
        Patient.arrival_time
    ).limit(20).all()

    current = Patient.query.filter(
        db.func.date(Patient.arrival_time) == today,
        Patient.status == 'Called'
    ).first()

    stations = [
        {'name':'X-Ray 01',   'status':'Active',      'waiting': Patient.query.filter_by(scan_type='X-Ray',      status='Waiting').count()},
        {'name':'X-Ray 02',   'status':'Active',      'waiting': 0},
        {'name':'Ultrasound', 'status':'Active',      'waiting': Patient.query.filter_by(scan_type='Ultrasound',  status='Waiting').count()},
        {'name':'CT Scan',    'status':'Active',      'waiting': Patient.query.filter_by(scan_type='CT Scan',     status='Waiting').count()},
        {'name':'MRI',        'status':'Maintenance', 'waiting': Patient.query.filter_by(scan_type='MRI',         status='Waiting').count()},
    ]

    return render_template('queue_display.html',
        queue=queue, current=current, stations=stations)
