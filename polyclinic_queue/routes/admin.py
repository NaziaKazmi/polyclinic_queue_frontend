from flask import Blueprint, render_template, request, make_response
from datetime import datetime, date, timedelta
import csv, io, math
from app import db
from models.patient import Patient

admin_bp = Blueprint('admin', __name__)

# ── Dashboard ────────────────────────────────────────────────────────────────
@admin_bp.route('/')
@admin_bp.route('/dashboard')
def dashboard():
    today = date.today()
    qs    = Patient.query.filter(db.func.date(Patient.arrival_time) == today)

    total   = qs.count()
    done    = qs.filter_by(status='Done').count()
    waiting = qs.filter_by(status='Waiting').count()
    priority_active = qs.filter(
        Patient.priority.in_(['Urgent','Elderly']),
        Patient.status == 'Waiting'
    ).count()

    # Avg wait last hour
    one_hour_ago = datetime.utcnow() - timedelta(hours=1)
    done_last_hr = qs.filter(
        Patient.status == 'Done',
        Patient.completed_time >= one_hour_ago
    ).all()
    avg_wait = 0
    if done_last_hr:
        waits = [p.actual_wait for p in done_last_hr if p.actual_wait]
        avg_wait = round(sum(waits)/len(waits), 1) if waits else 0

    throughput = round((done / total * 100), 1) if total else 0

    stations = [
        {'name':'X-Ray 01',   'status':'Active',      'waiting': Patient.query.filter_by(scan_type='X-Ray',     status='Waiting').count(), 'avg_wait':16, 'last_service':'08:00 AM'},
        {'name':'X-Ray 02',   'status':'Active',      'waiting': 0,                                                                       'avg_wait':9,  'last_service':'08:00 AM'},
        {'name':'Ultrasound', 'status':'Active',      'waiting': Patient.query.filter_by(scan_type='Ultrasound', status='Waiting').count(), 'avg_wait':15, 'last_service':'08:30 AM'},
        {'name':'CT Scan',    'status':'Active',      'waiting': Patient.query.filter_by(scan_type='CT Scan',    status='Waiting').count(), 'avg_wait':34, 'last_service':'09:00 AM'},
        {'name':'MRI',        'status':'Maintenance', 'waiting': 0,                                                                       'avg_wait':0,  'last_service':'Yesterday'},
    ]

    staff_list = [
        {'name':'Bilal Ahmed',    'role':'Radiographer',  'station':'X-Ray 01',   'since':'08:00 AM'},
        {'name':'Sana Mir',       'role':'Sonographer',   'station':'Ultrasound', 'since':'08:30 AM'},
        {'name':'Tariq Hussain',  'role':'CT Technician', 'station':'CT Scan',    'since':'09:00 AM'},
        {'name':'Faiza Khalid',   'role':'Receptionist',  'station':'Reception',  'since':'07:45 AM'},
    ]

    forecast_data = [waiting, min(waiting+3,20), min(waiting+8,30), min(waiting+4,25)]

    return render_template('admin_dashboard.html',
        stats={
            'total_today':    total,
            'priority_active':priority_active,
            'avg_wait':       avg_wait,
            'throughput':     throughput,
        },
        stations=stations,
        staff_list=staff_list,
        forecast_data=forecast_data,
    )

# ── Reports ──────────────────────────────────────────────────────────────────
@admin_bp.route('/reports')
def reports():
    date_to   = request.args.get('date_to',   date.today().isoformat())
    date_from = request.args.get('date_from', (date.today() - timedelta(days=7)).isoformat())
    scan_filter = request.args.get('scan_type', '')

    qs = Patient.query.filter(
        db.func.date(Patient.arrival_time) >= date_from,
        db.func.date(Patient.arrival_time) <= date_to,
    )
    if scan_filter:
        qs = qs.filter_by(scan_type=scan_filter)

    records = qs.order_by(Patient.arrival_time.desc()).limit(100).all()

    # Stats
    waits = [r.actual_wait for r in records if r.actual_wait]
    avg_wait = round(sum(waits)/len(waits), 1) if waits else 0

    # RMSE
    rmse_vals = [(r.predicted_wait - r.actual_wait)**2
                 for r in records if r.predicted_wait and r.actual_wait]
    rmse = round(math.sqrt(sum(rmse_vals)/len(rmse_vals)), 1) if rmse_vals else 0

    # Scan type averages
    scan_types = ['X-Ray','Ultrasound','CT Scan','MRI']
    scan_avgs  = []
    for s in scan_types:
        w = [r.actual_wait for r in records if r.scan_type==s and r.actual_wait]
        scan_avgs.append(round(sum(w)/len(w),1) if w else 0)

    # Daily volume last 7 days
    volume_labels, volume_data = [], []
    for i in range(6, -1, -1):
        d = date.today() - timedelta(days=i)
        volume_labels.append(d.strftime('%a %d'))
        volume_data.append(Patient.query.filter(
            db.func.date(Patient.arrival_time) == d).count())

    # Heatmap data (8am–3pm)
    hours = [8,9,10,11,12,13,14,15]
    heat_colors = ['#fad7a0','#f0b27a','#e59866','#e74c3c']
    heatmap = []
    for h in hours:
        count = Patient.query.filter(
            db.func.date(Patient.arrival_time) >= date_from,
            db.func.hour(Patient.arrival_time) == h
        ).count()
        intensity = min(int(count / 10), 3)
        heatmap.append({
            'label': f"{h if h<=12 else h-12}{'am' if h<12 else 'pm'}",
            'count': count,
            'color': heat_colors[intensity],
            'text_color': '#fff' if intensity >= 2 else '#2c3e50'
        })

    return render_template('reports.html',
        records=records,
        date_from=date_from, date_to=date_to,
        stats={'total':len(records),'avg_wait':avg_wait,'rmse':rmse,'week_change':'↓18'},
        scan_avgs=scan_avgs,
        volume_labels=volume_labels,
        volume_data=volume_data,
        heatmap=heatmap,
    )

# ── CSV export ───────────────────────────────────────────────────────────────
@admin_bp.route('/export-csv')
def export_csv():
    records = Patient.query.order_by(Patient.arrival_time.desc()).limit(1000).all()
    output  = io.StringIO()
    writer  = csv.writer(output)
    writer.writerow(['Token','Name','Contact','Scan Type','Priority','Referral',
                     'Arrival','Predicted Wait','Actual Wait','Status'])
    for r in records:
        writer.writerow([
            r.token_number, r.name, r.contact, r.scan_type, r.priority, r.referral,
            r.arrival_time.strftime('%Y-%m-%d %H:%M') if r.arrival_time else '',
            r.predicted_wait, r.actual_wait, r.status
        ])
    response = make_response(output.getvalue())
    response.headers['Content-Disposition'] = 'attachment; filename=polyclinic_queue_records.csv'
    response.headers['Content-type'] = 'text/csv'
    return response
