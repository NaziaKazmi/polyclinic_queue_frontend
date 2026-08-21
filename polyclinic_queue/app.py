from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from config import Config

db = SQLAlchemy()

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)

    # Register route blueprints
    from routes.reception  import reception_bp
    from routes.admin      import admin_bp
    from routes.technician import technician_bp
    from routes.api        import api_bp

    app.register_blueprint(reception_bp)
    app.register_blueprint(admin_bp,      url_prefix='/admin')
    app.register_blueprint(technician_bp, url_prefix='/tech')
    app.register_blueprint(api_bp,        url_prefix='/api')

    # Create all tables on first run
    with app.app_context():
        db.create_all()

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True)
