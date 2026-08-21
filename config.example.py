import os

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'polyclinic-secret-key-2026'
    SQLALCHEMY_DATABASE_URI = (
        'mysql+pymysql://root:YOUR_MYSQL_PASSWORD@localhost/polyclinic_db'
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Twilio WhatsApp (fill these after creating Twilio account)
    TWILIO_ACCOUNT_SID = os.environ.get('TWILIO_ACCOUNT_SID') or ''
    TWILIO_AUTH_TOKEN  = os.environ.get('TWILIO_AUTH_TOKEN')  or ''
    TWILIO_WHATSAPP_FROM = 'whatsapp:+14155238886'   # Twilio sandbox number