# Import all models here so Alembic's env.py picks up every table
# when it imports `models` and inspects Base.metadata.

from models.user import User, UserRole  # noqa: F401
from models.college import College, OwnershipType  # noqa: F401
from models.course import Course  # noqa: F401
from models.placement import Placement  # noqa: F401
from models.recruiter import Recruiter  # noqa: F401
from models.cutoff import Cutoff  # noqa: F401
from models.review import Review, ReviewReply, ReviewReplyVote, ReviewVote  # noqa: F401
from models.exam import Exam, ExamLevel  # noqa: F401
from models.location import Location, LocationLabel, LocationLabelLink  # noqa: F401
from models.article import Article  # noqa: F401
from models.program import Program  # noqa: F401
from models.lead import Lead, LeadReply, LeadShare, LeadType, LeadStatus  # noqa: F401
from models.newsletter import NewsletterSubscriber  # noqa: F401
from models.course_catalogue import CourseCatalogue  # noqa: F401
from models.specialisation import Specialisation  # noqa: F401
from models.ranking import RankingList, RankingEntry  # noqa: F401
from models.study_abroad import StudyAbroadItem  # noqa: F401
from models.collection import Collection  # noqa: F401
from models.site_content import SiteContent  # noqa: F401
from models.practice import PracticeItem  # noqa: F401
from models.home_field import HomeField  # noqa: F401
from models.hero_item import HeroItem  # noqa: F401
from models.tracking import Visitor, VisitSession, Event  # noqa: F401
from models.notification import Notification  # noqa: F401
from models.question import Question, QuestionHelpful  # noqa: F401
from models.collab import ChangeRequest, MessageThread, ThreadMessage  # noqa: F401
from models.password_reset import PasswordReset  # noqa: F401
from models.listing_priority import ListingPriority  # noqa: F401
from models.saved_college import SavedCollege  # noqa: F401
from models.practice_attempt import PracticeAttempt  # noqa: F401
from models.team_message import TeamMessage, TeamMessageRecipient  # noqa: F401
from models.community import Community, CommunityMember, CommunityPost, CommunityReaction, CommunityReply, CommunityUserStatus  # noqa: F401
from models.eligibility import EligibilityCriterion  # noqa: F401
from models.filter_entity import FilterEntity  # noqa: F401
