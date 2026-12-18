from app.routes.auth          import auth_bp
from app.routes.funding       import funding_bp
from app.routes.proposals     import proposals_bp
from app.routes.dashboard     import dashboard_bp
from app.routes.profile       import profile_bp
from app.routes.notifications import notifications_bp
from app.routes.ai            import ai_bp
from app.routes.admin         import admin_bp
from app.routes.publications  import publications_bp

__all__ = ['auth_bp', 'funding_bp', 'proposals_bp',
           'dashboard_bp', 'profile_bp', 'notifications_bp', 'ai_bp', 'admin_bp',
           'publications_bp']
