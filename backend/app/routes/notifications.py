"""
Notifications routes
GET   /api/notifications/              list user notifications
GET   /api/notifications/unread-count  unread count
PUT   /api/notifications/<id>/read     mark one as read
PUT   /api/notifications/read-all      mark all as read
DELETE /api/notifications/<id>         delete a notification
"""
from flask import Blueprint, request
from app import db
from app.models.notification import Notification
from app.utils.jwt_helper  import login_required
from app.utils.validators  import sanitise_int
from app.utils.responses   import ok, error, no_content

notifications_bp = Blueprint('notifications', __name__)


# ── GET /api/notifications/ ───────────────────────────────────
@notifications_bp.route('/', methods=['GET'])
@login_required
def list_notifications():
    user     = request.current_user
    unread   = request.args.get('unread', '').lower() == 'true'
    page     = sanitise_int(request.args.get('page',  1))
    per_page = min(sanitise_int(request.args.get('per_page', 20), minimum=1), 50)

    query = Notification.query.filter_by(user_id=user.user_id)
    if unread:
        query = query.filter_by(is_read=False)
    query = query.order_by(Notification.created_at.desc())

    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return ok({
        'notifications': [n.to_dict() for n in items],
        'total':  total,
        'page':   page,
        'per_page': per_page,
    })


# ── GET /api/notifications/unread-count ──────────────────────
@notifications_bp.route('/unread-count', methods=['GET'])
@login_required
def unread_count():
    user  = request.current_user
    count = Notification.query.filter_by(user_id=user.user_id, is_read=False).count()
    return ok({'unread_count': count})


# ── PUT /api/notifications/<id>/read ─────────────────────────
@notifications_bp.route('/<int:nid>/read', methods=['PUT'])
@login_required
def mark_read(nid: int):
    user = request.current_user
    notif = db.session.get(Notification, nid)
    if not notif or notif.user_id != user.user_id:
        return error('Notification not found.', 404)
    notif.is_read = True
    db.session.commit()
    return ok(notif.to_dict(), 'Marked as read.')


# ── PUT /api/notifications/read-all ──────────────────────────
@notifications_bp.route('/read-all', methods=['PUT'])
@login_required
def mark_all_read():
    user = request.current_user
    (Notification.query
     .filter_by(user_id=user.user_id, is_read=False)
     .update({'is_read': True}))
    db.session.commit()
    return ok(message='All notifications marked as read.')


# ── DELETE /api/notifications/<id> ───────────────────────────
@notifications_bp.route('/<int:nid>', methods=['DELETE'])
@login_required
def delete_notification(nid: int):
    user  = request.current_user
    notif = db.session.get(Notification, nid)
    if not notif or notif.user_id != user.user_id:
        return error('Notification not found.', 404)
    db.session.delete(notif)
    db.session.commit()
    return no_content()


# ── Helper: create a notification (called from other services) ─
def create_notification(user_id: int, message: str,
                        notification_type: str = 'system',
                        link: str = None):
    """Utility used by other route modules to push notifications."""
    notif = Notification(
        user_id=user_id,
        message=message,
        notification_type=notification_type,
        link=link,
    )
    db.session.add(notif)
    # Caller must commit the session
