"""
Database seeder — populates the DB with 12 funding opportunities,
a demo user (anika.sharma@biet.edu.in / Demo@1234), and sample proposals.

Run:
    cd backend
    python seed.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from datetime import date
from app import create_app, db
from app.models.user     import User
from app.models.funding  import FundingOpportunity
from app.models.proposal import Proposal
from app.models.saved    import SavedFunding
from app.models.publication import Publication


# ---------------------------------------------------------------------------
# 12 funding opportunities (column names match MySQL schema exactly)
# ---------------------------------------------------------------------------
OPPORTUNITIES = [
    dict(title='NSF Research Grant in Artificial Intelligence',
         organization='National Science Foundation',
         research_domain='Artificial Intelligence',
         funding_amount=500000, currency='USD',
         application_deadline=date(2027, 3, 15),
         eligibility='PhD Students, Researchers, Professors',
         description='Funding for groundbreaking AI research focused on machine learning, '
                     'neural networks, and ethical AI systems.',
         tags='AI,Machine Learning,Deep Learning',
         country='USA', opp_type='Federal Grant', status='open'),

    dict(title='European Research Council – Advanced Grant',
         organization='European Research Council',
         research_domain='Biotechnology',
         funding_amount=2500000, currency='USD',
         application_deadline=date(2027, 4, 20),
         eligibility='Senior Researchers, Professors',
         description='ERC Advanced Grants support exceptional established research leaders '
                     'to pursue frontier research.',
         tags='Biotech,Life Sciences,Innovation',
         country='EU', opp_type='International Grant', status='open'),

    dict(title='NIH R01 Research Project Grant',
         organization='National Institutes of Health',
         research_domain='Healthcare & Medicine',
         funding_amount=750000, currency='USD',
         application_deadline=date(2027, 2, 25),
         eligibility='Researchers, Professors',
         description='Support for health-related research and development based on the mission of the NIH.',
         tags='Healthcare,Biomedical,Clinical Research',
         country='USA', opp_type='Federal Grant', status='open'),

    dict(title='Gates Foundation Global Development Grant',
         organization='Bill & Melinda Gates Foundation',
         research_domain='Global Health',
         funding_amount=1200000, currency='USD',
         application_deadline=date(2027, 5, 10),
         eligibility='All Researchers',
         description='Grants for projects addressing global health challenges in low-income countries.',
         tags='Global Health,Development,Sustainability',
         country='Global', opp_type='Private Grant', status='open'),

    dict(title='DARPA Young Faculty Award',
         organization='Defense Advanced Research Projects Agency',
         research_domain='Engineering & Technology',
         funding_amount=300000, currency='USD',
         application_deadline=date(2027, 6, 1),
         eligibility='Early Career Researchers, Professors',
         description='YFA program identifies and engages rising research stars in junior faculty positions.',
         tags='Defense,Engineering,Technology',
         country='USA', opp_type='Federal Grant', status='open'),

    dict(title='DST SERB Core Research Grant',
         organization='Department of Science & Technology, India',
         research_domain='Science & Technology',
         funding_amount=50000000, currency='INR',
         application_deadline=date(2027, 7, 30),
         eligibility='Researchers, Faculty',
         description='CRG provides financial assistance for carrying out research in frontier areas '
                     'of science and technology.',
         tags='Science,Technology,India',
         country='India', opp_type='Government Grant', status='open'),

    dict(title='Welcome Trust Investigator Award',
         organization='Welcome Trust',
         research_domain='Life Sciences',
         funding_amount=3000000, currency='USD',
         application_deadline=date(2027, 1, 15),
         eligibility='Mid-career and Senior Researchers',
         description='Support scientists to pursue bold and creative research with the potential '
                     'to transform understanding of life.',
         tags='Life Sciences,Biology,Chemistry',
         country='UK', opp_type='Private Grant', status='closing-soon'),

    dict(title='Google Research Scholar Program',
         organization='Google LLC',
         research_domain='Computer Science',
         funding_amount=60000, currency='USD',
         application_deadline=date(2027, 4, 1),
         eligibility='Early Career Faculty, PhD Students',
         description='Unrestricted gifts to support research at universities around the world.',
         tags='Computer Science,AI,Web Technologies',
         country='Global', opp_type='Industry Grant', status='open'),

    dict(title='Horizon Europe Research Grant',
         organization='European Commission',
         research_domain='Climate & Environment',
         funding_amount=1800000, currency='USD',
         application_deadline=date(2027, 8, 20),
         eligibility='All Researchers, Institutions',
         description='Funding for climate research addressing sustainability and environmental '
                     'challenges in Europe.',
         tags='Climate,Environment,Green Energy',
         country='EU', opp_type='International Grant', status='open'),

    dict(title='MIT Solve Challenge Grant',
         organization='Massachusetts Institute of Technology',
         research_domain='Social Innovation',
         funding_amount=100000, currency='USD',
         application_deadline=date(2027, 3, 28),
         eligibility='Students, Researchers, Startups',
         description='Solving world challenges through technology-based solutions focused on social impact.',
         tags='Innovation,Social Impact,Technology',
         country='Global', opp_type='Academic Grant', status='open'),

    dict(title='Fulbright Scholar Program',
         organization='U.S. Department of State',
         research_domain='Humanities & Social Sciences',
         funding_amount=45000, currency='USD',
         application_deadline=date(2027, 9, 1),
         eligibility='Faculty, Researchers',
         description='Exchange program for lecturing and conducting research outside the U.S.',
         tags='Exchange,Humanities,International',
         country='Global', opp_type='Government Grant', status='open'),

    dict(title='Amazon Research Awards',
         organization='Amazon Web Services',
         research_domain='Cloud Computing',
         funding_amount=80000, currency='USD',
         application_deadline=date(2027, 5, 25),
         eligibility='Faculty, PhD Students',
         description='Unrestricted funds and AWS credits to support academic research on cloud computing.',
         tags='Cloud,AWS,Computer Science',
         country='Global', opp_type='Industry Grant', status='open'),

    # ── Additional opportunities ensuring every domain has rich listings ──
    dict(title='OpenAI & Academic AI Safety Fellowship',
         organization='AI Safety Research Consortium',
         research_domain='Artificial Intelligence',
         funding_amount=350000, currency='USD',
         application_deadline=date(2027, 6, 18),
         eligibility='PhD Students, Postdocs, Faculty',
         description='Supports research on interpretable machine learning, alignment, and trustworthy foundation models.',
         tags='AI,Safety,Interpretability,LLM',
         country='Global', opp_type='Industry Grant', status='open'),

    dict(title='DBT Biotechnology Ignition Grant (BIG)',
         organization='Biotechnology Industry Research Assistance Council (BIRAC)',
         research_domain='Biotechnology',
         funding_amount=5000000, currency='INR',
         application_deadline=date(2027, 4, 30),
         eligibility='Researchers, Biotech Startups, Faculty',
         description='Supports proof-of-concept bio-innovation in genomics, CRISPR diagnostics, and synthetic biology.',
         tags='Biotechnology,Genomics,CRISPR,India',
         country='India', opp_type='Government Grant', status='open'),

    dict(title='NSF Atmospheric & Climate Resilience Grant',
         organization='National Science Foundation',
         research_domain='Climate & Environment',
         funding_amount=650000, currency='USD',
         application_deadline=date(2027, 7, 12),
         eligibility='Universities, Research Institutes',
         description='Funds high-resolution climate modeling, carbon capture, and sustainable urban resilience projects.',
         tags='Climate,Sustainability,Carbon,Environment',
         country='USA', opp_type='Federal Grant', status='open'),

    dict(title='ACM / Microsoft Systems & Cybersecurity Award',
         organization='Microsoft Research',
         research_domain='Computer Science',
         funding_amount=150000, currency='USD',
         application_deadline=date(2027, 5, 15),
         eligibility='Faculty, PhD Researchers',
         description='Supports foundational advances in distributed systems, cryptography, formal verification, and security.',
         tags='Cybersecurity,Systems,Algorithms,Computer Science',
         country='Global', opp_type='Industry Grant', status='open'),

    dict(title='EPSRC Frontier Engineering & Robotics Grant',
         organization='UK Research and Innovation (EPSRC)',
         research_domain='Engineering & Technology',
         funding_amount=950000, currency='USD',
         application_deadline=date(2027, 8, 5),
         eligibility='Academic Researchers, Engineering Faculty',
         description='Funding for autonomous robotics, smart manufacturing, sustainable infrastructure, and MEMS devices.',
         tags='Robotics,Engineering,Automation,Manufacturing',
         country='UK', opp_type='Government Grant', status='open'),

    dict(title='ICMR Extramural Biomedical Research Grant',
         organization='Indian Council of Medical Research',
         research_domain='Healthcare & Medicine',
         funding_amount=15000000, currency='INR',
         application_deadline=date(2027, 5, 20),
         eligibility='Medical & Engineering Faculty, Clinical Researchers',
         description='Supports translational medical diagnostics, digital health, medical imaging, and clinical trials.',
         tags='Healthcare,Medical Imaging,Diagnostics,India',
         country='India', opp_type='Government Grant', status='open'),

    dict(title='AHRC Humanities & Digital Society Grant',
         organization='Arts and Humanities Research Council',
         research_domain='Humanities & Social Sciences',
         funding_amount=220000, currency='USD',
         application_deadline=date(2027, 9, 14),
         eligibility='Faculty, Postdoctoral Fellows',
         description='Supports interdisciplinary research on digital ethics, cultural heritage, linguistics, and public policy.',
         tags='Humanities,Policy,Ethics,Social Sciences',
         country='UK', opp_type='Government Grant', status='open'),

    dict(title='EMBO Young Investigator & Life Sciences Grant',
         organization='European Molecular Biology Organization',
         research_domain='Life Sciences',
         funding_amount=400000, currency='USD',
         application_deadline=date(2027, 4, 15),
         eligibility='Early Career Group Leaders, Life Scientists',
         description='Supports molecular biology, cellular neuroscience, microbiology, and biochemistry laboratories.',
         tags='Molecular Biology,Life Sciences,Neuroscience',
         country='EU', opp_type='International Grant', status='open'),

    dict(title='Simons Foundation Mathematics & Physical Sciences Grant',
         organization='Simons Foundation',
         research_domain='Physics & Mathematics',
         funding_amount=420000, currency='USD',
         application_deadline=date(2027, 6, 25),
         eligibility='Mathematics & Physics Faculty, Researchers',
         description='Supports pure and applied mathematics, theoretical physics, statistical mechanics, and astrophysics.',
         tags='Mathematics,Physics,Theoretical,Statistics',
         country='USA', opp_type='Private Grant', status='open'),

    dict(title='NSF Mathematical & Quantum Physics Investigator Award',
         organization='National Science Foundation',
         research_domain='Physics & Mathematics',
         funding_amount=580000, currency='USD',
         application_deadline=date(2027, 8, 12),
         eligibility='University Faculty, Postdocs, PhD Students',
         description='Funding for quantum computing theory, condensed matter physics, partial differential equations, and topology.',
         tags='Quantum Physics,Mathematics,PDE,Algebra',
         country='USA', opp_type='Federal Grant', status='open'),

    dict(title='Ashoka & Skoll Social Innovation Catalyst Fund',
         organization='Skoll Foundation',
         research_domain='Social Innovation',
         funding_amount=250000, currency='USD',
         application_deadline=date(2027, 7, 5),
         eligibility='Researchers, Civic Labs, Social Enterprises',
         description='Supports scalable community technology, rural education, and inclusive accessibility solutions.',
         tags='Social Innovation,Accessibility,Community,Impact',
         country='Global', opp_type='Private Grant', status='open'),

    dict(title='EU Marie Skłodowska-Curie Interdisciplinary Grant',
         organization='European Research Executive Agency',
         research_domain='Science & Technology',
         funding_amount=850000, currency='USD',
         application_deadline=date(2027, 9, 10),
         eligibility='PhD Candidates, Postdocs, Faculty',
         description='Supports cross-border frontier research in photonics, advanced materials, and emerging STEM fields.',
         tags='Science,Materials,Photonics,EU',
         country='EU', opp_type='International Grant', status='open'),

    dict(title='WHO & Wellcome Global Epidemic Preparedness Grant',
         organization='World Health Organization TDR',
         research_domain='Global Health',
         funding_amount=900000, currency='USD',
         application_deadline=date(2027, 6, 30),
         eligibility='Global Health Researchers, Public Health Institutes',
         description='Funds infectious disease surveillance, vaccine delivery logistics, and low-resource clinical tools.',
         tags='Global Health,Epidemiology,Vaccines,WHO',
         country='Global', opp_type='International Grant', status='open'),

    dict(title='Google Cloud & CNCF Distributed Infrastructure Grant',
         organization='Cloud Native Computing Foundation',
         research_domain='Cloud Computing',
         funding_amount=120000, currency='USD',
         application_deadline=date(2027, 7, 22),
         eligibility='Faculty, PhD Students, Systems Engineers',
         description='Supports research on serverless scheduling, Kubernetes observability, and edge-cloud orchestration.',
         tags='Cloud Computing,Kubernetes,Serverless,Distributed Systems',
         country='Global', opp_type='Industry Grant', status='open'),
]


# ---------------------------------------------------------------------------
# Seeder
# ---------------------------------------------------------------------------
def seed():
    app = create_app()
    with app.app_context():

        # ── Funding opportunities (insert any missing by title) ────────────
        existing_titles = {o.title for o in FundingOpportunity.query.with_entities(FundingOpportunity.title).all()}
        added_opps = 0
        for opp_data in OPPORTUNITIES:
            if opp_data['title'] not in existing_titles:
                db.session.add(FundingOpportunity(**opp_data))
                added_opps += 1
        if added_opps:
            db.session.commit()
            print(f'[OK] Seeded {added_opps} new funding opportunities.')
        else:
            print('[INFO] Funding opportunities already seeded - skipping.')
            print('[INFO] Funding opportunities already seeded - skipping.')

        # ── Demo user ─────────────────────────────────────────────────────
        demo_email = 'anika.sharma@biet.edu.in'
        user = User.query.filter_by(email=demo_email).first()
        if not user:
            user = User(
                full_name       = 'Dr. Anika Sharma',
                email           = demo_email,
                role            = 'professor',
                phone           = '+91 98765 43210',
                institution     = 'Bapuji Institute of Engineering & Technology',
                department      = 'Computer Science & Engineering',
                research_domain = 'Artificial Intelligence',
                interests       = 'Machine Learning, Deep Learning, NLP, Computer Vision',
                bio             = 'Specializing in AI and machine learning, with 10+ years of '
                                  'research experience in neural networks and deep learning.',
                orcid           = '0000-0002-1825-0097',
                website         = 'https://biet.ac.in/dr-anika',
            )
            user.set_password('Demo@1234')
            db.session.add(user)
            db.session.commit()
            print('[OK] Demo user created.')
        else:
            print('[INFO] Demo user already exists - skipping.')

        # ── Sample proposals ──────────────────────────────────────────────
        if Proposal.query.filter_by(user_id=user.user_id).count() == 0:
            proposals = [
                Proposal(
                    user_id          = user.user_id,
                    funding_id       = 1,
                    research_title   = 'AI-Based Early Disease Detection',
                    research_domain  = 'Artificial Intelligence',
                    pi_name          = 'Dr. Anika Sharma',
                    institution      = 'BIET Davangere',
                    problem_statement= 'Early detection of neurodegenerative diseases remains challenging '
                                       'due to lack of robust AI-driven diagnostic tools.',
                    objectives       = '1. Develop a deep learning model for early disease detection.\n'
                                       '2. Validate the model on clinical datasets.\n'
                                       '3. Publish findings in a peer-reviewed journal.',
                    methodology      = 'Convolutional Neural Networks trained on MRI datasets with '
                                       'transfer learning from ImageNet weights.',
                    expected_outcomes= 'A validated AI model achieving >90% sensitivity for early detection.',
                    estimated_budget = 250000,
                    currency         = 'USD',
                    proposal_status  = 'submitted',
                    ai_score         = 82,
                ),
                Proposal(
                    user_id          = user.user_id,
                    funding_id       = 9,
                    research_title   = 'Climate Change Impact Modelling',
                    research_domain  = 'Climate & Environment',
                    pi_name          = 'Dr. Anika Sharma',
                    institution      = 'BIET Davangere',
                    problem_statement= 'Accurate regional climate impact models are needed for policy decisions.',
                    objectives       = '1. Build high-resolution climate impact models for South Asia.',
                    proposal_status  = 'draft',
                    ai_score         = 45,
                ),
                Proposal(
                    user_id          = user.user_id,
                    funding_id       = 1,
                    research_title   = 'Quantum Computing for Drug Discovery',
                    research_domain  = 'Computer Science',
                    pi_name          = 'Dr. Anika Sharma',
                    institution      = 'BIET Davangere',
                    problem_statement= 'Drug discovery is bottlenecked by computational limitations.',
                    objectives       = '1. Apply quantum algorithms to protein folding.\n'
                                       '2. Reduce simulation time by 10x.',
                    methodology      = 'Variational Quantum Eigensolver (VQE) on IBM Quantum hardware.',
                    expected_outcomes= '10x speedup in molecular simulation for three benchmark compounds.',
                    estimated_budget = 500000,
                    currency         = 'USD',
                    proposal_status  = 'approved',
                    ai_score         = 94,
                ),
            ]
            db.session.add_all(proposals)

            # Save a few opportunities for the demo user
            for fid in [1, 3, 7]:
                opp = db.session.get(FundingOpportunity, fid)
                if opp:
                    db.session.add(SavedFunding(user_id=user.user_id, funding_id=fid))

            db.session.commit()
            print('[OK] Sample proposals and saved opportunities created.')
        else:
            print('[INFO] Proposals already seeded - skipping.')

        # ── Primary demo professor account (Santosh K C) ──────────────────
        primary_email = 'santoshkc@bietdvg.edu'
        primary_user = User.query.filter_by(email=primary_email).first()
        if not primary_user:
            primary_user = User(
                full_name       = 'Dr. Santosh K C',
                email           = primary_email,
                role            = 'professor',
                phone           = '+919886134300',
                institution     = 'Bapuji Institute of Engineering & Technology',
                department      = 'Computer Science & Engineering',
                research_domain = 'Artificial Intelligence',
                interests       = 'Machine Learning, Deep Learning, NLP, Computer Vision',
                bio             = 'Specializing in AI and machine learning, with 17 years of teaching experience and 10+ years of research experience in Medical Image Processing.',
                orcid           = '0000-0002-1825-0097',
                website         = 'https://kcsantoshbiet.wordpress.com',
            )
            primary_user.set_password('Santosh@18')
            db.session.add(primary_user)
            db.session.commit()

            sample_pubs = [
                ('Smart hydroponic farming system using IoT-integrated deep learning for real-time nutrient monitoring and climate control', 2026, 'IoT, Deep Learning, Smart Farming'),
                ('Plant leaf disease detection using hybrid feature extraction techniques', 2024, 'Image Processing, Feature Extraction, Agriculture'),
                ('Machine Learning Techniques for Gender Recognition and Age Prediction Using Digital Images of Human Dentition', 2024, 'Machine Learning, Medical Imaging, Dentition'),
                ('Performance Evaluation of LIBSVM and MSVM in Human Age Estimation and Gender Identification from Digital Images of Femur bone', 2022, 'SVM, Medical Imaging, Classification'),
                ('Novel approach to determine age and gender from wrist x-ray images', 2021, 'Medical Imaging, X-Ray, Age Estimation'),
                ('Implementation of K-Means Clustering Approach for the Edge Detection and Disease Identification of Cotton Leave', 2018, 'K-Means Clustering, Edge Detection, Agriculture'),
            ]
            for title, yr, tags in sample_pubs:
                db.session.add(Publication(
                    user_id=primary_user.user_id,
                    title=title,
                    authors='Santhosh K C',
                    venue='Journal',
                    publication_year=yr,
                    publication_type='Journal Article',
                    tags=tags,
                ))
            db.session.commit()
            print('[OK] Primary demo professor account and publications seeded.')
        elif primary_user.check_password('Santu@18'):
            primary_user.set_password('Santosh@18')
            db.session.commit()
            print('[OK] Updated primary demo professor password.')

        print('\n[DONE] Database seeded successfully!')
        print(f'  Demo login: email={demo_email}  password=Demo@1234')


if __name__ == '__main__':
    seed()
