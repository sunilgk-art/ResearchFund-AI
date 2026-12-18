from app.models.user         import User
from app.models.funding      import FundingOpportunity
from app.models.proposal     import Proposal
from app.models.saved        import SavedFunding
from app.models.notification import Notification
from app.models.publication  import Publication

# Backward-compatibility alias (old code may reference SavedOpportunity)
SavedOpportunity = SavedFunding

__all__ = ['User', 'FundingOpportunity', 'Proposal', 'SavedFunding',
           'SavedOpportunity', 'Notification', 'Publication']
