from datetime import datetime
from app import db

class Patient(db.Model):
    __tablename__ = 'patients'

    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(100), nullable=False)
    contact       = db.Column(db.String(20),  nullable=False)
    referral      = db.Column(db.String(50),  nullable=False)   # OPD / Emergency / Ward
    scan_type     = db.Column(db.String(30),  nullable=False)   # X-Ray / Ultrasound / CT / MRI
    priority      = db.Column(db.String(20),  nullable=False)   # Routine / Urgent / Elderly
    token_number  = db.Column(db.String(10),  nullable=False)
    arrival_time  = db.Column(db.DateTime,    default=datetime.utcnow)
    called_time   = db.Column(db.DateTime,    nullable=True)
    completed_time= db.Column(db.DateTime,    nullable=True)
    predicted_wait= db.Column(db.Float,       nullable=True)    # minutes
    actual_wait   = db.Column(db.Float,       nullable=True)    # minutes
    status        = db.Column(db.String(20),  default='Waiting') # Waiting/Called/Done

    def to_dict(self):
        return {
            'id':            self.id,
            'name':          self.name,
            'contact':       self.contact,
            'scan_type':     self.scan_type,
            'priority':      self.priority,
            'token_number':  self.token_number,
            'arrival_time':  self.arrival_time.strftime('%H:%M') if self.arrival_time else '',
            'predicted_wait':self.predicted_wait,
            'status':        self.status,
        }
