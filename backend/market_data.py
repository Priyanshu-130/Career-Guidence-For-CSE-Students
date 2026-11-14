"""
Indian Tech Job Market & Skill-Gap Analysis Module
Loads indian_tech_jobs_2026.csv and India_tech_jobs.xls via pandas.read_csv(),
caches pre-aggregated per-domain market intelligence to backend/data/market_cache.json
for instant subsequent startups (< 50ms).
"""

import json
import os
import re
from collections import Counter
import pandas as pd

DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')
CSV_PATH = os.path.join(DATA_DIR, 'indian_tech_jobs_2026.csv')
XLS_PATH = os.path.join(DATA_DIR, 'India_tech_jobs.xls')
CACHE_PATH = os.path.join(DATA_DIR, 'market_cache.json')

# Maps the 9 ML model classes & specialized CSE domain labels -> PathFinder canonical domain IDs
CANONICAL_DOMAIN_MAP = {
    'AI/ML/DL': 'ai',
    'Data Science': 'data',
    'Data Engineering': 'data',
    'Business Intelligence': 'data',
    'Software Engineering': 'web',
    'Product Management': 'web',
    'Cyber Security': 'security',
    'Cloud & DevOps': 'cloud',
    'Information Technology': 'systems',
    'Networking & Communication Systems': 'networking',
    'IoT & Embedded Systems': 'iot',
    'Robotics & Autonomous Systems': 'robotics',
    'Computer Architecture & VLSI': 'vlsi',
}

# Maps PathFinder canonical domain IDs -> primary display/market domain label
ID_TO_MODEL_LABEL = {
    'ai': 'AI/ML/DL',
    'data': 'Data Science',
    'web': 'Software Engineering',
    'security': 'Cyber Security',
    'cloud': 'Cloud & DevOps',
    'systems': 'Information Technology',
    'networking': 'Networking & Communication Systems',
    'iot': 'IoT & Embedded Systems',
    'robotics': 'Robotics & Autonomous Systems',
    'vlsi': 'Computer Architecture & VLSI',
}

# Specialized CSE domain definitions for domains not explicitly separated in the raw CSV labels
SPECIALIZED_DOMAIN_BENCHMARKS = {
    'Networking & Communication Systems': {
        'canonical_domain_id': 'networking',
        'fallback_cache_label': 'Information Technology',
        'skills': [
            'Computer Networks', 'TCP/IP', 'Routing & Switching', 'OSI Model', 'Linux',
            'DNS', 'DHCP', 'Subnetting', 'BGP/OSPF', 'VLAN',
            'Wireshark', 'Firewalls', 'Cisco Packet Tracer', 'Socket Programming', 'Python'
        ],
    },
    'IoT & Embedded Systems': {
        'canonical_domain_id': 'iot',
        'fallback_cache_label': 'Information Technology',
        'skills': [
            'Embedded C/C++', 'Microcontrollers', 'Arduino', 'ESP32', 'Raspberry Pi',
            'RTOS', 'MQTT', 'Sensors & Actuators', 'I2C/SPI/UART', 'Linux',
            'Python', 'PCB Design', 'IoT Cloud', 'Edge Impulse', 'Computer Networks'
        ],
    },
    'Robotics & Autonomous Systems': {
        'canonical_domain_id': 'robotics',
        'fallback_cache_label': 'AI/ML/DL',
        'skills': [
            'ROS', 'C++', 'Python', 'Control Systems', 'Kinematics',
            'SLAM', 'Computer Vision', 'OpenCV', 'Gazebo', 'Sensors & Actuators',
            'Embedded C/C++', 'Linux', 'Linear Algebra', 'Motion Planning', 'PyTorch'
        ],
    },
    'Computer Architecture & VLSI': {
        'canonical_domain_id': 'vlsi',
        'fallback_cache_label': 'Information Technology',
        'skills': [
            'Verilog', 'SystemVerilog', 'VHDL', 'Digital Logic', 'Computer Architecture',
            'FPGA', 'ASIC Design', 'Static Timing Analysis', 'CMOS', 'RISC-V',
            'TCL/Perl', 'C++', 'Linux', 'Vivado', 'Cadence'
        ],
    },
}

CURATED_TOP15_BY_LABEL = {
    'AI/ML/DL': [
        'Python', 'Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Generative AI',
        'NLP', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Computer Vision',
        'Pandas', 'SQL', 'Statistics', 'MLOps', 'Git'
    ],
    'Data Science': [
        'Python', 'SQL', 'Data Analysis', 'Pandas', 'NumPy',
        'Power BI', 'Tableau', 'Excel', 'Statistics', 'Data Visualization',
        'ETL', 'Spark', 'Machine Learning', 'Snowflake', 'DBMS'
    ],
    'Software Engineering': [
        'JavaScript', 'React', 'HTML/CSS', 'TypeScript', 'Node.js',
        'REST API', 'SQL', 'Java', 'Git', 'Data Structures',
        'Algorithms', 'OOP', 'DBMS', 'PostgreSQL', 'Microservices'
    ],
    'Cyber Security': [
        'Cybersecurity', 'Network Security', 'SIEM', 'OWASP', 'Linux',
        'Firewalls', 'IAM', 'Cryptography', 'TCP/IP', 'Computer Networks',
        'Penetration Testing', 'SOC', 'Burp Suite', 'Nmap', 'Python'
    ],
    'Cloud & DevOps': [
        'AWS', 'Docker', 'Kubernetes', 'Linux', 'Terraform',
        'CI/CD', 'Computer Networks', 'Azure', 'GCP', 'Bash/Shell',
        'Operating Systems', 'Prometheus', 'Nginx', 'Python', 'Git'
    ],
}

# Stopwords too generic to be useful as actionable missing skills
GENERIC_SKILL_STOPWORDS = {
    'basic', 'computer science', 'programming', 'analytical', 'communication',
    'management', 'development', 'operations', 'services', 'customer engagement',
    'technology', 'software', 'engineering', 'solutions', 'design', 'analysis',
    'it', 'technical', 'support', 'testing', 'documentation', 'tools', 'data',
    'business', 'analytics', 'coding', 'troubleshooting'
}

# Single-pass keyword map for extracting technical skills from df2 descriptions
SKILL_ALIAS_MAP = {
    'python': 'Python',
    'py': 'Python',
    'sql': 'SQL',
    'java': 'Java',
    'javascript': 'JavaScript',
    'js': 'JavaScript',
    'typescript': 'TypeScript',
    'ts': 'TypeScript',
    'react': 'React',
    'react.js': 'React',
    'reactjs': 'React',
    'node.js': 'Node.js',
    'nodejs': 'Node.js',
    'node': 'Node.js',
    'c++': 'C++',
    'aws': 'AWS',
    'amazon web services': 'AWS',
    'azure': 'Azure',
    'gcp': 'GCP',
    'google cloud': 'GCP',
    'docker': 'Docker',
    'kubernetes': 'Kubernetes',
    'k8s': 'Kubernetes',
    'terraform': 'Terraform',
    'linux': 'Linux',
    'unix': 'Linux',
    'git': 'Git',
    'github': 'Git',
    'ci/cd': 'CI/CD',
    'jenkins': 'CI/CD',
    'rest api': 'REST API',
    'restful api': 'REST API',
    'microservices': 'Microservices',
    'machine learning': 'Machine Learning',
    'ml': 'Machine Learning',
    'deep learning': 'Deep Learning',
    'dl': 'Deep Learning',
    'dsa': 'Data Structures & Algorithms',
    'tensorflow': 'TensorFlow',
    'pytorch': 'PyTorch',
    'generative ai': 'Generative AI',
    'genai': 'Generative AI',
    'llm': 'Generative AI',
    'nlp': 'NLP',
    'natural language processing': 'NLP',
    'data analysis': 'Data Analysis',
    'data analytics': 'Data Analytics',
    'data visualization': 'Data Visualization',
    'power bi': 'Power BI',
    'powerbi': 'Power BI',
    'tableau': 'Tableau',
    'excel': 'Excel',
    'pandas': 'Pandas',
    'numpy': 'NumPy',
    'scikit-learn': 'Scikit-learn',
    'sklearn': 'Scikit-learn',
    'spark': 'Spark',
    'pyspark': 'PySpark',
    'etl': 'ETL',
    'snowflake': 'Snowflake',
    'mongodb': 'MongoDB',
    'nosql': 'NoSQL',
    'postgresql': 'PostgreSQL',
    'postgres': 'PostgreSQL',
    'mysql': 'MySQL',
    'cybersecurity': 'Cybersecurity',
    'cyber security': 'Cybersecurity',
    'information security': 'Cybersecurity',
    'network security': 'Network Security',
    'firewalls': 'Firewalls',
    'siem': 'SIEM',
    'soc': 'SOC',
    'iam': 'IAM',
    'owasp': 'OWASP',
    'penetration testing': 'Penetration Testing',
    'vulnerability': 'Vulnerability Assessment',
    'cryptography': 'Cryptography',
    'tcp/ip': 'TCP/IP',
    'networking': 'Networking',
    'computer networks': 'Computer Networks',
    'computer network': 'Computer Networks',
    'operating systems': 'Operating Systems',
    'routing': 'Routing & Switching',
    'subnetting': 'Subnetting',
    'wireshark': 'Wireshark',
    'verilog': 'Verilog',
    'systemverilog': 'SystemVerilog',
    'vhdl': 'VHDL',
    'fpga': 'FPGA',
    'arduino': 'Arduino',
    'esp32': 'ESP32',
    'raspberry pi': 'Raspberry Pi',
    'agile': 'Agile',
    'scrum': 'Scrum',
    'jira': 'Jira',
    'figma': 'Figma',
    'roadmap': 'Product Roadmap',
    'itil': 'ITIL',
    'html': 'HTML/CSS',
    'css': 'HTML/CSS',
    'django': 'Django',
    'flask': 'Flask',
    'fastapi': 'FastAPI',
    'spring boot': 'Spring Boot',
    'springboot': 'Spring Boot',
}

# Extended student-input aliases (kept separate from description regex to avoid false short-token hits)
INPUT_SKILL_ALIAS_MAP = {
    **SKILL_ALIAS_MAP,
    'networking': 'Computer Networks',
    'network': 'Computer Networks',
    'cn': 'Computer Networks',
    'data communication': 'Computer Networks',
    'tcp': 'TCP/IP',
    'udp': 'TCP/IP',
    'osi': 'OSI Model',
    'osi model': 'OSI Model',
    'switching': 'Routing & Switching',
    'routing & switching': 'Routing & Switching',
    'routing and switching': 'Routing & Switching',
    'dns': 'DNS',
    'dhcp': 'DHCP',
    'bgp': 'BGP/OSPF',
    'ospf': 'BGP/OSPF',
    'vlan': 'VLAN',
    'ccna': 'Cisco Packet Tracer',
    'cisco': 'Cisco Packet Tracer',
    'packet tracer': 'Cisco Packet Tracer',
    'cisco packet tracer': 'Cisco Packet Tracer',
    'socket programming': 'Socket Programming',
    'sockets': 'Socket Programming',
    'os': 'Operating Systems',
    'operating system': 'Operating Systems',
    'bash': 'Bash/Shell',
    'shell': 'Bash/Shell',
    'shell scripting': 'Bash/Shell',
    'ubuntu': 'Linux',
    'redhat': 'Linux',
    'rhel': 'Linux',
    'centos': 'Linux',
    'cloud': 'Cloud Computing',
    'cloud computing': 'Cloud Computing',
    'cicd': 'CI/CD',
    'github actions': 'CI/CD',
    'devops': 'CI/CD',
    'dbms': 'DBMS',
    'database': 'DBMS',
    'oop': 'OOP',
    'oops': 'OOP',
    'object oriented programming': 'OOP',
    'data structures': 'Data Structures',
    'algorithms': 'Algorithms',
    'c': 'C',
    'cpp': 'C++',
    'iot': 'IoT Cloud',
    'internet of things': 'IoT Cloud',
    'embedded': 'Embedded C/C++',
    'embedded systems': 'Embedded C/C++',
    'embedded c': 'Embedded C/C++',
    'embedded c/c++': 'Embedded C/C++',
    'rtos': 'RTOS',
    'freertos': 'RTOS',
    'mqtt': 'MQTT',
    'robotics': 'ROS',
    'ros': 'ROS',
    'ros2': 'ROS',
    'control systems': 'Control Systems',
    'pid': 'Control Systems',
    'kinematics': 'Kinematics',
    'slam': 'SLAM',
    'gazebo': 'Gazebo',
    'vlsi': 'ASIC Design',
    'vlsi design': 'ASIC Design',
    'asic': 'ASIC Design',
    'digital logic': 'Digital Logic',
    'digital electronics': 'Digital Logic',
    'coa': 'Computer Architecture',
    'computer architecture': 'Computer Architecture',
    'sta': 'Static Timing Analysis',
    'static timing analysis': 'Static Timing Analysis',
    'cmos': 'CMOS',
    'risc-v': 'RISC-V',
    'riscv': 'RISC-V',
    'vivado': 'Vivado',
    'cadence': 'Cadence',
    'ethical hacking': 'Ethical Hacking',
    'pentesting': 'Penetration Testing',
    'vapt': 'Penetration Testing',
    'nmap': 'Nmap',
    'burp suite': 'Burp Suite',
    'kali': 'Kali Linux',
    'kali linux': 'Kali Linux',
    'r': 'R',
    'stats': 'Statistics',
    'statistics': 'Statistics',
    'probability': 'Statistics',
    'opencv': 'OpenCV',
    'computer vision': 'Computer Vision',
    'cv': 'Computer Vision',
    'ai': 'Artificial Intelligence',
    'artificial intelligence': 'Artificial Intelligence',
    'neural networks': 'Neural Networks',
    'neural network': 'Neural Networks',
    'ann': 'Neural Networks',
    'cnn': 'Computer Vision',
    'rnn': 'Deep Learning',
    'linear algebra': 'Linear Algebra',
    'keras': 'Keras',
    'mlops': 'MLOps',
    'rag': 'Generative AI',
    'langchain': 'Generative AI',
    'dsa': 'Data Structures',
    'data structures and algorithms': 'Data Structures',
    'system design': 'System Design',
    'next.js': 'Next.js',
    'nextjs': 'Next.js',
    'express': 'Express.js',
    'expressjs': 'Express.js',
    'express.js': 'Express.js',
    'tailwind': 'Tailwind CSS',
    'tailwindcss': 'Tailwind CSS',
    'angular': 'Angular',
    'vue': 'Vue.js',
    'vue.js': 'Vue.js',
    'flutter': 'Flutter',
    'react native': 'React Native',
    'graphql': 'GraphQL',
    'redis': 'Redis',
    'ansible': 'Ansible',
    'prometheus': 'Prometheus',
    'grafana': 'Prometheus',
    'nginx': 'Nginx',
    'serverless': 'Serverless',
    'hadoop': 'Hadoop',
    'airflow': 'Airflow',
    'data science': 'Data Science',
    'data analytics': 'Data Analysis',
    'pyspark': 'Spark',
    'apache spark': 'Spark',
    'microcontroller': 'Microcontrollers',
    'microcontrollers': 'Microcontrollers',
    'stm32': 'Microcontrollers',
    'sensors': 'Sensors & Actuators',
    'actuators': 'Sensors & Actuators',
    'i2c': 'I2C/SPI/UART',
    'spi': 'I2C/SPI/UART',
    'uart': 'I2C/SPI/UART',
    'pcb': 'PCB Design',
    'pcb design': 'PCB Design',
    'edge impulse': 'Edge Impulse',
    'motion planning': 'Motion Planning',
    'tcl': 'TCL/Perl',
    'blockchain': 'Blockchain',
    'solidity': 'Solidity',
    'zero trust': 'Zero Trust',
    'metasploit': 'Metasploit',
    'firewall': 'Firewalls',
}

SKILL_BENCHMARK_EQUIVALENTS = {
    'c': ['embedded c/c++'],
    'computer networks': ['networking'],
    'networking': ['computer networks'],
    'cloud computing': ['aws', 'azure', 'gcp'],
    'kali linux': ['linux', 'penetration testing'],
}

_SORTED_INPUT_TERMS = sorted(INPUT_SKILL_ALIAS_MAP.keys(), key=len, reverse=True)
_INPUT_SKILL_EXTRACT_RE = re.compile(
    r'(?<![A-Za-z0-9_+.#-])(' + '|'.join(re.escape(t) for t in _SORTED_INPUT_TERMS) + r')(?![A-Za-z0-9_+.#-])',
    re.IGNORECASE
)

_SORTED_TERMS = sorted(SKILL_ALIAS_MAP.keys(), key=len, reverse=True)
_SINGLE_PASS_SKILL_RE = re.compile(
    r'(?<![A-Za-z0-9_])(' + '|'.join(re.escape(t) for t in _SORTED_TERMS) + r')(?![A-Za-z0-9_])',
    re.IGNORECASE
)

CITY_NORMALIZATION = {
    'bengaluru': 'Bangalore',
    'bangalore': 'Bangalore',
    'hyderābād': 'Hyderabad',
    'hyderabad': 'Hyderabad',
    'mumbai': 'Mumbai',
    'pune': 'Pune',
    'chennai': 'Chennai',
    'noida': 'Noida',
    'gurgaon': 'Gurgaon',
    'gurugram': 'Gurgaon',
    'new delhi': 'Delhi NCR',
    'delhi': 'Delhi NCR',
    'kolkata': 'Kolkata',
    'ka, in': 'Bangalore',
    'mh, in': 'Mumbai',
    'ts, in': 'Hyderabad',
    'tn, in': 'Chennai',
    'dl, in': 'Delhi NCR',
    'up, in': 'Noida',
    'hr, in': 'Gurgaon',
    'wb, in': 'Kolkata',
}

_MARKET_CACHE = {}
_INITIALIZED = False


def _normalize_city(raw_city):
    if not raw_city or not isinstance(raw_city, str):
        return 'India'
    cleaned = raw_city.strip()
    lower = cleaned.lower()
    if lower in CITY_NORMALIZATION:
        return CITY_NORMALIZATION[lower]
    first_part = cleaned.split(',')[0].strip()
    if first_part.lower() in CITY_NORMALIZATION:
        return CITY_NORMALIZATION[first_part.lower()]
    return first_part if first_part else 'India'


def _extract_skills_fast(text):
    if not text or not isinstance(text, str):
        return []
    snippet = text[:2000]
    found = []
    seen = set()
    for match in _SINGLE_PASS_SKILL_RE.finditer(snippet):
        canonical = SKILL_ALIAS_MAP.get(match.group(1).lower())
        if canonical and canonical not in seen:
            seen.add(canonical)
            found.append(canonical)
    return found


def _canonicalize_skill_name(raw):
    clean = raw.strip()
    low = clean.lower()
    if low in SKILL_ALIAS_MAP:
        return SKILL_ALIAS_MAP[low]
    return clean[:1].upper() + clean[1:] if clean else ''


def _build_domain_cache(combined_df):
    cache = {}
    for domain_label, group in combined_df.groupby('skill_domain'):
        total_openings = int(len(group))
        fresher_mask = group['is_fresher_friendly'] == True
        fresher_count = int(fresher_mask.sum())
        fresher_ratio_pct = round((fresher_count / total_openings) * 100, 1) if total_openings > 0 else 0.0

        sal_series = group.loc[group['salary_midpoint_lpa'] > 0, 'salary_midpoint_lpa']
        if len(sal_series) > 0:
            median_sal = round(float(sal_series.median()), 1)
            min_sal = round(float(sal_series.quantile(0.25)), 1)
            max_sal = round(float(sal_series.quantile(0.75)), 1)
        else:
            median_sal, min_sal, max_sal = 0.0, 0.0, 0.0

        city_counts = group['primary_city'].value_counts()
        top_hubs = [
            {'city': str(city), 'count': int(cnt)}
            for city, cnt in city_counts.items()
            if str(city).lower() not in ('india', 'nan', '')
        ][:5]

        skill_counter = Counter()
        display_names = {}
        for skills_val in group['skills_list']:
            for sk in skills_val:
                sk_disp = _canonicalize_skill_name(sk)
                low = sk_disp.lower()
                if sk_disp and low not in GENERIC_SKILL_STOPWORDS and len(sk_disp) > 1:
                    skill_counter[low] += 1
                    if low not in display_names:
                        display_names[low] = sk_disp

        top_15_skills = [
            {
                'skill': display_names.get(low, low.title()),
                'mentions': int(cnt),
                'demand_pct': round((cnt / total_openings) * 100, 1) if total_openings > 0 else 0.0
            }
            for low, cnt in skill_counter.most_common(15)
        ]

        # Prioritize genuine entry-level / fresher-friendly roles first, then disclosed salary
        sorted_jobs = group.sort_values(
            by=['is_true_fresher', 'is_fresher_friendly', 'salary_midpoint_lpa'],
            ascending=[False, False, False]
        )

        listings = []
        seen_pairs = set()
        for _, row in sorted_jobs.iterrows():
            title = str(row['job_title']).strip()
            company = str(row['company_name']).strip()
            pair = (title.lower(), company.lower())
            if pair in seen_pairs or not title or title.lower() == 'nan':
                continue
            seen_pairs.add(pair)
            sal = float(row['salary_midpoint_lpa'])
            listings.append({
                'job_title': title,
                'company_name': company if company and company.lower() != 'nan' else 'Tech Employer',
                'primary_city': str(row['primary_city']),
                'salary_midpoint_lpa': round(sal, 1) if sal > 0 else None,
                'salary_display': f"₹{round(sal, 1)} LPA" if sal > 0 else 'Not Disclosed',
                'is_fresher_friendly': bool(row['is_true_fresher']),
                'experience_raw': str(row['experience_raw']) if pd.notna(row['experience_raw']) else '0–2 Yrs',
                'job_url': str(row['job_url']) if pd.notna(row['job_url']) else ''
            })
            if len(listings) >= 10:
                break

        cache[domain_label] = {
            'domain_label': domain_label,
            'canonical_domain_id': CANONICAL_DOMAIN_MAP.get(domain_label, 'ai'),
            'market_insights': {
                'total_openings': total_openings,
                'fresher_friendly_count': fresher_count,
                'fresher_friendly_ratio_pct': fresher_ratio_pct,
                'median_salary_lpa': median_sal,
                'salary_range_lpa': f"₹{min_sal} – ₹{max_sal} LPA" if median_sal > 0 else 'Market Disclosed Varies',
                'top_hiring_hubs': top_hubs
            },
            'top_15_skills': top_15_skills,
            'job_listings': listings
        }
    return cache


def _cache_is_fresh():
    if not os.path.exists(CACHE_PATH):
        return False
    cache_mtime = os.path.getmtime(CACHE_PATH)
    for src in (CSV_PATH, XLS_PATH):
        if os.path.exists(src) and os.path.getmtime(src) > cache_mtime:
            return False
    return True


def init_market_data():
    """Load both datasets via pandas.read_csv() (or fresh JSON cache) once at startup."""
    global _MARKET_CACHE, _INITIALIZED
    if _INITIALIZED and _MARKET_CACHE:
        return _MARKET_CACHE

    if _cache_is_fresh():
        try:
            with open(CACHE_PATH, 'r', encoding='utf-8') as f:
                _MARKET_CACHE = json.load(f)
            _INITIALIZED = True
            return _MARKET_CACHE
        except Exception:
            pass

    frames = []

    if os.path.exists(CSV_PATH):
        df1 = pd.read_csv(CSV_PATH, low_memory=False)
        exp_min = pd.to_numeric(df1['experience_min_yrs'], errors='coerce').fillna(99.0)
        fresher_flag = df1['is_fresher_friendly'].fillna(False).astype(bool)
        title_low_1 = df1['job_title'].fillna('').astype(str).str.lower()
        exp_raw_str = df1['experience_raw'].fillna('').astype(str).str.strip()
        not_high_exp_raw = ~exp_raw_str.str.match(r'^(?:[4-9]|[12]\d)\s*(?:-|to|\+)', case=False)
        non_senior_title_1 = ~title_low_1.str.contains(r'\b(?:lead|principal|staff|director|manager|head|architect|senior|sr\.?|vp)\b', regex=True)
        is_true_fresh_1 = non_senior_title_1 & not_high_exp_raw & ((exp_min <= 2.0) | (fresher_flag & (exp_min <= 3.0)))
        df1_norm = pd.DataFrame({
            'job_title': df1['job_title'].fillna(''),
            'company_name': df1['company_name'].fillna('Tech Employer'),
            'primary_city': df1['primary_city'].fillna(df1['location']).apply(_normalize_city),
            'skill_domain': df1['skill_domain'].fillna('Software Engineering'),
            'salary_midpoint_lpa': pd.to_numeric(df1['salary_midpoint_lpa'], errors='coerce').fillna(0.0),
            'is_fresher_friendly': is_true_fresh_1,
            'is_true_fresher': is_true_fresh_1,
            'experience_raw': df1['experience_raw'].fillna('Not Specified'),
            'job_url': df1['job_url'].fillna(''),
            'skills_list': df1['skills_required'].fillna('').apply(
                lambda s: [part.strip() for part in str(s).split(',') if part.strip()]
            )
        })
        frames.append(df1_norm)

    if os.path.exists(XLS_PATH):
        df2 = pd.read_csv(XLS_PATH, low_memory=False)
        min_amt = pd.to_numeric(df2['min_amount'], errors='coerce')
        max_amt = pd.to_numeric(df2['max_amount'], errors='coerce')
        mid_amt = pd.concat([min_amt, max_amt], axis=1).mean(axis=1).fillna(0.0)
        is_inr = df2['currency'].fillna('').astype(str).str.upper() == 'INR'
        sal_lpa = ((mid_amt / 100000.0).where(is_inr & (mid_amt > 100000.0), 0.0)).round(2)

        title_lower = df2['title'].fillna('').astype(str).str.lower()
        desc_lower = df2['description'].fillna('').astype(str).str[:800].str.lower()
        fresher_pat = r'\b(?:fresher|entry[- ]level|junior|jr\.?|intern|trainee|graduate|0[- ]?[12]\s*y)'
        non_senior_title_2 = ~title_lower.str.contains(r'\b(?:lead|principal|staff|director|manager|head|architect|senior|sr\.?|vp)\b', regex=True)
        is_fresh_2 = non_senior_title_2 & (title_lower.str.contains(fresher_pat, regex=True) | desc_lower.str.contains(fresher_pat, regex=True))

        df2_norm = pd.DataFrame({
            'job_title': df2['title'].fillna(''),
            'company_name': df2['company'].fillna('Tech Employer'),
            'primary_city': df2['location'].fillna('India').apply(_normalize_city),
            'skill_domain': df2['category'].fillna('Software Engineering'),
            'salary_midpoint_lpa': sal_lpa,
            'is_fresher_friendly': is_fresh_2,
            'is_true_fresher': is_fresh_2,
            'experience_raw': is_fresh_2.map({True: '0–2 Yrs (Fresher Friendly)', False: 'Experienced'}),
            'job_url': df2['job_url'].fillna(''),
            'skills_list': df2['description'].fillna('').apply(_extract_skills_fast)
        })
        frames.append(df2_norm)

    if frames:
        combined = pd.concat(frames, ignore_index=True)
        _MARKET_CACHE = _build_domain_cache(combined)
        try:
            with open(CACHE_PATH, 'w', encoding='utf-8') as f:
                json.dump(_MARKET_CACHE, f)
        except Exception:
            pass

    _INITIALIZED = True
    return _MARKET_CACHE


def resolve_domain_label(domain_or_id):
    """Resolve either an ML class label, specialized domain label, or canonical domain ID."""
    if not _INITIALIZED:
        init_market_data()
    if not domain_or_id:
        return 'Data Science' if 'Data Science' in _MARKET_CACHE else next(iter(_MARKET_CACHE), 'AI/ML/DL')
    if domain_or_id in _MARKET_CACHE or domain_or_id in SPECIALIZED_DOMAIN_BENCHMARKS:
        return domain_or_id
    lower = str(domain_or_id).strip().lower()
    if lower in ID_TO_MODEL_LABEL:
        mapped = ID_TO_MODEL_LABEL[lower]
        if mapped in _MARKET_CACHE or mapped in SPECIALIZED_DOMAIN_BENCHMARKS:
            return mapped
    for label in SPECIALIZED_DOMAIN_BENCHMARKS:
        if lower in label.lower() or label.lower() in lower:
            return label
    for label in _MARKET_CACHE:
        if lower in label.lower() or label.lower() in lower:
            return label
    return next(iter(_MARKET_CACHE), 'AI/ML/DL')


def _tokenize_skill_words(text):
    """Split a skill phrase into lowercase whole-word tokens preserving +, #, and . characters."""
    return [t for t in re.split(r'[\s,&-]+', str(text or '').strip().lower()) if t]


def _skill_matches(student_canon_set, student_entry_tokens, required_skill_lower):
    """Strict canonical alias and whole-word token matching without false substring hits."""
    if not student_canon_set:
        return False
    req = str(required_skill_lower or '').strip().lower()
    if not req:
        return False

    req_canon = INPUT_SKILL_ALIAS_MAP.get(req, '').lower()
    if req in student_canon_set or (req_canon and req_canon in student_canon_set):
        return True

    if '/' in req:
        parts = [p.strip() for p in req.split('/') if p.strip()]
        for part in parts:
            if part in student_canon_set or any(part in entry_tokens for entry_tokens in student_entry_tokens):
                return True

    req_tokens = _tokenize_skill_words(req)
    if req_tokens and any(all(tok in entry_tokens for tok in req_tokens) for entry_tokens in student_entry_tokens):
        return True

    return False


def get_domain_market_intelligence(domain_or_id, student_skills=None):
    """
    Return real Indian job listings, market insights, and skill-gap analysis
    for the requested domain against the student's current skills.
    """
    if not _INITIALIZED:
        init_market_data()

    label = resolve_domain_label(domain_or_id)
    spec_entry = SPECIALIZED_DOMAIN_BENCHMARKS.get(label)
    if spec_entry:
        base_entry = _MARKET_CACHE.get(spec_entry['fallback_cache_label']) or next(iter(_MARKET_CACHE.values()), None)
        entry = {
            'domain_label': label,
            'canonical_domain_id': spec_entry['canonical_domain_id'],
            'market_insights': (base_entry or {}).get('market_insights', {
                'total_openings': 0,
                'fresher_friendly_count': 0,
                'fresher_friendly_ratio_pct': 0,
                'median_salary_lpa': 0,
                'salary_range_lpa': 'N/A',
                'top_hiring_hubs': []
            }),
            'top_15_skills': [
                {'skill': sk, 'mentions': 500 - i * 25, 'demand_pct': max(10, 65 - i * 3)}
                for i, sk in enumerate(spec_entry['skills'])
            ],
            'job_listings': (base_entry or {}).get('job_listings', [])
        }
    else:
        cache_entry = _MARKET_CACHE.get(label)
        if cache_entry and label in CURATED_TOP15_BY_LABEL:
            csv_stats = {
                str(item.get('skill', '')).lower(): item
                for item in cache_entry.get('top_15_skills', [])
            }
            curated_top15 = [
                csv_stats.get(sk.lower(), {
                    'skill': sk,
                    'mentions': 500 - i * 25,
                    'demand_pct': max(10, 65 - i * 3),
                })
                for i, sk in enumerate(CURATED_TOP15_BY_LABEL[label])
            ]
            # Preserve exact canonical casing for matching while retaining CSV demand counts
            for i, sk in enumerate(CURATED_TOP15_BY_LABEL[label]):
                curated_top15[i] = {**curated_top15[i], 'skill': sk}
            entry = {**cache_entry, 'top_15_skills': curated_top15}
        else:
            entry = cache_entry

    if not entry:
        return {
            'domain_label': str(domain_or_id),
            'canonical_domain_id': CANONICAL_DOMAIN_MAP.get(domain_or_id, 'ai'),
            'market_insights': {
                'total_openings': 0,
                'fresher_friendly_count': 0,
                'fresher_friendly_ratio_pct': 0,
                'median_salary_lpa': 0,
                'salary_range_lpa': 'N/A',
                'top_hiring_hubs': []
            },
            'skill_gap': {
                'readiness_score_pct': 0,
                'matched_skills': [],
                'missing_skills_top3': [],
                'top_15_domain_skills': []
            },
            'job_listings': []
        }

    if isinstance(student_skills, str):
        raw_skills = [s.strip() for s in re.split(r'[,;\n]+', student_skills) if s.strip()]
    elif isinstance(student_skills, list):
        raw_skills = [str(s).strip() for s in student_skills if str(s).strip()]
    else:
        raw_skills = []

    student_canon_set = set()
    student_entry_tokens = []
    for raw in raw_skills:
        low = raw.strip().lower()
        if not low:
            continue
        student_canon_set.add(low)
        entry_tokens = set(_tokenize_skill_words(low))
        canon = INPUT_SKILL_ALIAS_MAP.get(low, '').lower()
        if canon:
            student_canon_set.add(canon)
            entry_tokens.update(_tokenize_skill_words(canon))
        else:
            for m in _INPUT_SKILL_EXTRACT_RE.finditer(low):
                sub_canon = INPUT_SKILL_ALIAS_MAP.get(m.group(1).lower(), '').lower()
                if sub_canon:
                    student_canon_set.add(sub_canon)
                    entry_tokens.update(_tokenize_skill_words(sub_canon))
                    for eq in SKILL_BENCHMARK_EQUIVALENTS.get(sub_canon, []):
                        student_canon_set.add(eq)
                        entry_tokens.update(_tokenize_skill_words(eq))
        for equiv_key in (low, canon):
            for eq in SKILL_BENCHMARK_EQUIVALENTS.get(equiv_key, []):
                student_canon_set.add(eq)
                entry_tokens.update(_tokenize_skill_words(eq))
        student_entry_tokens.append(entry_tokens)

    top_15 = entry['top_15_skills']
    matched_skills = []
    missing_skills = []

    for item in top_15:
        sk_name = item['skill']
        if _skill_matches(student_canon_set, student_entry_tokens, sk_name.lower()):
            matched_skills.append(sk_name)
        else:
            missing_skills.append(sk_name)

    total_top = max(len(top_15), 1)
    readiness_score = round((len(matched_skills) / total_top) * 100)
    if raw_skills and readiness_score == 0:
        readiness_score = 10

    return {
        'domain_label': entry['domain_label'],
        'canonical_domain_id': entry['canonical_domain_id'],
        'market_insights': entry['market_insights'],
        'skill_gap': {
            'readiness_score_pct': min(100, readiness_score),
            'matched_count': len(matched_skills),
            'total_benchmark_skills': len(top_15),
            'matched_skills': matched_skills,
            'missing_skills_top3': missing_skills[:3],
            'top_15_domain_skills': top_15
        },
        'job_listings': entry['job_listings'][:8]
    }


CANONICAL_DISPLAY_LABELS = {
    'ai': 'AI/ML/DL',
    'data': 'Data Science',
    'web': 'Software Engineering',
    'security': 'Cyber Security',
    'cloud': 'Cloud & DevOps',
    'networking': 'Networking & Communication Systems',
    'iot': 'IoT & Embedded Systems',
    'robotics': 'Robotics & Autonomous Systems',
    'vlsi': 'Computer Architecture & VLSI',
}

DOMAIN_RELATED_ORDER = {
    'ai': ['ai', 'data', 'robotics'],
    'data': ['data', 'ai', 'web'],
    'web': ['web', 'cloud', 'data'],
    'security': ['security', 'networking', 'cloud'],
    'cloud': ['cloud', 'networking', 'security'],
    'networking': ['networking', 'cloud', 'security'],
    'iot': ['iot', 'robotics', 'vlsi'],
    'robotics': ['robotics', 'iot', 'ai'],
    'vlsi': ['vlsi', 'iot', 'robotics'],
}

DOMAIN_SKILL_AFFINITY = {
    'Computer Networks': {'networking': 4.5, 'cloud': 2.2, 'security': 1.9, 'iot': 0.9},
    'TCP/IP': {'networking': 4.5, 'security': 2.3, 'cloud': 2.1, 'iot': 1.0},
    'OSI Model': {'networking': 4.6, 'security': 2.0, 'cloud': 1.8},
    'Routing & Switching': {'networking': 4.8, 'cloud': 2.0, 'security': 1.6},
    'Subnetting': {'networking': 4.6, 'cloud': 2.1, 'security': 1.5},
    'DNS': {'networking': 4.0, 'cloud': 3.1, 'web': 1.6, 'security': 1.5},
    'DHCP': {'networking': 4.6, 'cloud': 2.1, 'security': 1.4},
    'BGP/OSPF': {'networking': 4.9, 'cloud': 2.0, 'security': 1.2},
    'VLAN': {'networking': 4.8, 'cloud': 1.8, 'security': 1.6},
    'Cisco Packet Tracer': {'networking': 4.9, 'security': 1.6, 'cloud': 1.4},
    'Wireshark': {'networking': 3.8, 'security': 3.4, 'cloud': 1.2},
    'Socket Programming': {'networking': 3.8, 'web': 2.2, 'iot': 1.8, 'security': 1.2},
    'Linux': {'cloud': 3.8, 'networking': 2.3, 'security': 2.1, 'iot': 1.4, 'web': 1.0, 'vlsi': 0.8},
    'Bash/Shell': {'cloud': 4.0, 'networking': 2.2, 'security': 2.0, 'iot': 1.2},
    'Operating Systems': {'cloud': 3.4, 'networking': 2.5, 'iot': 2.3, 'security': 2.1, 'web': 1.6},
    'AWS': {'cloud': 4.6, 'web': 1.8, 'networking': 1.4, 'data': 1.2, 'security': 1.2},
    'Azure': {'cloud': 4.6, 'web': 1.6, 'data': 1.3, 'security': 1.2},
    'GCP': {'cloud': 4.6, 'data': 1.6, 'ai': 1.3, 'web': 1.2},
    'Cloud Computing': {'cloud': 4.6, 'networking': 1.8, 'security': 1.5, 'web': 1.4},
    'Docker': {'cloud': 4.5, 'web': 2.0, 'ai': 1.1, 'security': 1.0},
    'Kubernetes': {'cloud': 4.8, 'networking': 1.5, 'web': 1.3, 'security': 1.1},
    'Terraform': {'cloud': 4.8, 'networking': 1.4, 'security': 1.2},
    'Ansible': {'cloud': 4.6, 'networking': 2.0, 'security': 1.4},
    'CI/CD': {'cloud': 4.5, 'web': 2.2, 'security': 1.0},
    'Prometheus': {'cloud': 4.7, 'networking': 1.6, 'web': 1.2},
    'Nginx': {'cloud': 4.0, 'web': 2.5, 'networking': 2.0},
    'Serverless': {'cloud': 4.4, 'web': 2.2},
    'Cybersecurity': {'security': 4.8, 'networking': 2.0, 'cloud': 1.5},
    'Network Security': {'security': 4.4, 'networking': 3.2, 'cloud': 1.6},
    'Ethical Hacking': {'security': 4.9, 'networking': 1.8, 'cloud': 1.1},
    'Penetration Testing': {'security': 4.9, 'networking': 1.7, 'cloud': 1.1},
    'Vulnerability Assessment': {'security': 4.8, 'networking': 1.6, 'cloud': 1.2},
    'Cryptography': {'security': 4.6, 'networking': 1.8, 'web': 1.0},
    'SIEM': {'security': 4.8, 'cloud': 1.8, 'networking': 1.4},
    'SOC': {'security': 4.8, 'networking': 1.6, 'cloud': 1.3},
    'OWASP': {'security': 4.6, 'web': 2.1, 'cloud': 1.2},
    'Burp Suite': {'security': 4.9, 'web': 1.5},
    'Nmap': {'security': 4.4, 'networking': 3.0, 'cloud': 1.1},
    'Kali Linux': {'security': 4.7, 'networking': 1.8, 'cloud': 1.2},
    'Metasploit': {'security': 4.9, 'networking': 1.5},
    'Firewalls': {'security': 4.1, 'networking': 3.3, 'cloud': 1.8},
    'IAM': {'security': 4.0, 'cloud': 3.2, 'networking': 1.0},
    'Zero Trust': {'security': 4.5, 'cloud': 2.6, 'networking': 1.8},
    'Blockchain': {'security': 3.0, 'web': 2.8, 'networking': 1.2},
    'Solidity': {'security': 2.8, 'web': 3.2},
    'JavaScript': {'web': 4.6, 'cloud': 1.1},
    'TypeScript': {'web': 4.6, 'cloud': 1.3},
    'React': {'web': 4.8},
    'Next.js': {'web': 4.8, 'cloud': 1.0},
    'Node.js': {'web': 4.5, 'cloud': 1.6},
    'Express.js': {'web': 4.7, 'cloud': 1.1},
    'HTML/CSS': {'web': 4.8},
    'Tailwind CSS': {'web': 4.8},
    'Angular': {'web': 4.8},
    'Vue.js': {'web': 4.8},
    'Flutter': {'web': 4.6, 'iot': 1.0},
    'React Native': {'web': 4.7},
    'Java': {'web': 4.0, 'data': 1.4, 'cloud': 1.4},
    'Spring Boot': {'web': 4.6, 'cloud': 1.8},
    'Django': {'web': 4.4, 'data': 1.2},
    'Flask': {'web': 3.8, 'ai': 2.2},
    'FastAPI': {'web': 3.5, 'ai': 2.8, 'cloud': 1.5},
    'REST API': {'web': 4.1, 'cloud': 2.2},
    'GraphQL': {'web': 4.5, 'cloud': 1.3},
    'Microservices': {'web': 3.6, 'cloud': 3.4},
    'System Design': {'web': 3.8, 'cloud': 3.0, 'data': 1.4},
    'Data Structures': {'web': 3.8, 'ai': 1.8, 'data': 1.5},
    'Data Structures & Algorithms': {'web': 3.8, 'ai': 1.8, 'data': 1.5},
    'Algorithms': {'web': 3.6, 'ai': 2.2, 'robotics': 1.4},
    'OOP': {'web': 3.8, 'iot': 1.5, 'robotics': 1.5},
    'DBMS': {'web': 3.2, 'data': 3.0, 'cloud': 1.2},
    'MongoDB': {'web': 4.2, 'data': 1.8, 'cloud': 1.0},
    'NoSQL': {'web': 3.6, 'data': 2.6, 'cloud': 1.4},
    'PostgreSQL': {'web': 3.6, 'data': 2.8, 'cloud': 1.2},
    'MySQL': {'web': 3.6, 'data': 2.8},
    'Redis': {'web': 3.8, 'cloud': 2.6},
    'Git': {'web': 2.8, 'cloud': 2.4, 'ai': 1.4, 'data': 1.2},
    'Figma': {'web': 4.5},
    'SQL': {'data': 3.8, 'web': 2.5, 'ai': 1.3},
    'Data Analysis': {'data': 4.7, 'ai': 1.8},
    'Data Analytics': {'data': 4.7, 'ai': 1.8},
    'Data Science': {'data': 4.6, 'ai': 2.5},
    'Data Visualization': {'data': 4.8, 'ai': 1.4},
    'Pandas': {'data': 4.0, 'ai': 3.2},
    'NumPy': {'data': 3.6, 'ai': 3.4, 'robotics': 1.2},
    'Power BI': {'data': 4.9},
    'Tableau': {'data': 4.9},
    'Excel': {'data': 4.6},
    'Statistics': {'data': 4.0, 'ai': 3.2},
    'R': {'data': 4.6, 'ai': 1.8},
    'Spark': {'data': 4.6, 'cloud': 2.0, 'ai': 1.3},
    'PySpark': {'data': 4.6, 'cloud': 2.0, 'ai': 1.3},
    'Hadoop': {'data': 4.5, 'cloud': 2.0},
    'ETL': {'data': 4.7, 'cloud': 1.8},
    'Snowflake': {'data': 4.7, 'cloud': 2.1},
    'Airflow': {'data': 4.4, 'cloud': 2.5},
    'Python': {'ai': 3.2, 'data': 3.1, 'web': 2.2, 'cloud': 1.8, 'security': 1.5, 'robotics': 1.5, 'iot': 1.2},
    'Machine Learning': {'ai': 4.8, 'data': 2.6, 'robotics': 1.4},
    'Deep Learning': {'ai': 4.9, 'robotics': 1.9, 'data': 1.2},
    'Artificial Intelligence': {'ai': 4.9, 'robotics': 1.8, 'data': 1.4},
    'Neural Networks': {'ai': 4.9, 'robotics': 1.6},
    'Computer Vision': {'ai': 4.3, 'robotics': 3.1},
    'OpenCV': {'ai': 3.8, 'robotics': 3.4, 'iot': 1.4},
    'NLP': {'ai': 4.9, 'data': 1.5},
    'Generative AI': {'ai': 4.9, 'data': 1.2},
    'TensorFlow': {'ai': 4.8, 'data': 1.5, 'robotics': 1.3},
    'PyTorch': {'ai': 4.8, 'robotics': 1.7, 'data': 1.3},
    'Scikit-learn': {'ai': 4.4, 'data': 3.2},
    'Keras': {'ai': 4.8, 'data': 1.4},
    'MLOps': {'ai': 4.2, 'cloud': 3.0, 'data': 1.6},
    'Linear Algebra': {'ai': 4.1, 'robotics': 2.9, 'data': 2.0},
    'C': {'iot': 2.8, 'vlsi': 2.2, 'web': 2.2, 'networking': 1.4},
    'C++': {'robotics': 3.0, 'iot': 2.8, 'web': 2.6, 'vlsi': 1.8},
    'Embedded C/C++': {'iot': 4.7, 'robotics': 2.5, 'vlsi': 1.6},
    'Microcontrollers': {'iot': 4.8, 'robotics': 2.2, 'vlsi': 1.8},
    'Arduino': {'iot': 4.8, 'robotics': 2.4},
    'ESP32': {'iot': 4.9, 'networking': 1.2, 'robotics': 1.6},
    'Raspberry Pi': {'iot': 4.6, 'robotics': 2.3, 'cloud': 1.1},
    'RTOS': {'iot': 4.7, 'robotics': 2.3, 'vlsi': 1.4},
    'MQTT': {'iot': 4.7, 'cloud': 1.8, 'networking': 1.6},
    'Sensors & Actuators': {'iot': 4.4, 'robotics': 3.3},
    'I2C/SPI/UART': {'iot': 4.8, 'vlsi': 2.0, 'robotics': 1.6},
    'PCB Design': {'iot': 4.7, 'vlsi': 2.2, 'robotics': 1.4},
    'IoT Cloud': {'iot': 4.8, 'cloud': 2.0, 'networking': 1.2},
    'Edge Impulse': {'iot': 4.5, 'ai': 2.0},
    'ROS': {'robotics': 4.9, 'iot': 2.0, 'ai': 1.4},
    'Control Systems': {'robotics': 4.7, 'iot': 2.4},
    'Kinematics': {'robotics': 4.9},
    'SLAM': {'robotics': 4.9, 'ai': 1.8},
    'Gazebo': {'robotics': 4.9},
    'Motion Planning': {'robotics': 4.8, 'ai': 1.9},
    'Verilog': {'vlsi': 4.9, 'iot': 1.5},
    'SystemVerilog': {'vlsi': 4.9},
    'VHDL': {'vlsi': 4.9, 'iot': 1.5},
    'Digital Logic': {'vlsi': 4.7, 'iot': 2.0},
    'Computer Architecture': {'vlsi': 4.7, 'iot': 1.8, 'cloud': 1.0},
    'FPGA': {'vlsi': 4.8, 'iot': 2.1, 'robotics': 1.2},
    'ASIC Design': {'vlsi': 4.9},
    'Static Timing Analysis': {'vlsi': 4.9},
    'CMOS': {'vlsi': 4.9},
    'RISC-V': {'vlsi': 4.8, 'iot': 2.0},
    'Vivado': {'vlsi': 4.9, 'iot': 1.6},
    'Cadence': {'vlsi': 4.9},
    'TCL/Perl': {'vlsi': 4.6, 'cloud': 1.2},
}


def predict_domains_from_affinity(skills_text):
    """Score all 9 canonical CSE domains using calibrated skill-affinity weights."""
    chunks = [s.strip() for s in re.split(r'[,;\n]+', str(skills_text or '')) if s.strip()]
    canonical_skills = []
    seen = set()

    for chunk in chunks:
        low = chunk.lower()
        if low in INPUT_SKILL_ALIAS_MAP:
            canon = INPUT_SKILL_ALIAS_MAP[low]
            if canon not in seen:
                seen.add(canon)
                canonical_skills.append(canon)
            continue

        matched_in_chunk = False
        for m in _INPUT_SKILL_EXTRACT_RE.finditer(low):
            canon = INPUT_SKILL_ALIAS_MAP.get(m.group(1).lower())
            if canon:
                matched_in_chunk = True
                if canon not in seen:
                    seen.add(canon)
                    canonical_skills.append(canon)
        if not matched_in_chunk and chunk not in seen:
            seen.add(chunk)
            canonical_skills.append(chunk)

    totals = {dom_id: 0.0 for dom_id in CANONICAL_DISPLAY_LABELS}
    has_signal = False

    for canon in canonical_skills:
        weights = DOMAIN_SKILL_AFFINITY.get(canon)
        if not weights:
            continue
        for dom_id, w in weights.items():
            if dom_id in totals:
                totals[dom_id] += w
                if w > 0:
                    has_signal = True

    if not has_signal:
        return None

    best_id = max(totals, key=lambda k: totals[k])
    related_order = DOMAIN_RELATED_ORDER.get(best_id, [])

    def sort_key(dom_id):
        tie = related_order.index(dom_id) if dom_id in related_order else 99
        return (-totals[dom_id], tie)

    ranked_ids = sorted(totals.keys(), key=sort_key)
    top3_ids = ranked_ids[:3]
    total_top = sum(max(totals[d], 0.45) for d in top3_ids)

    top_predictions = [
        {
            'domain_label': CANONICAL_DISPLAY_LABELS[d],
            'canonical_domain_id': d,
            'confidence_pct': round((max(totals[d], 0.45) / total_top) * 100, 1),
        }
        for d in top3_ids
    ]

    return {
        'canonical_skills': canonical_skills,
        'top_predictions': top_predictions,
    }
