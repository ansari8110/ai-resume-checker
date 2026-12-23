// Skill dictionary. One skill per line:  Name | aliases (comma separated) | group
// - The name itself is always matched, ignoring case.
// - An alias starting with "=" is matched with exact case. When a skill name is also an
//   everyday English word (Go, Excel, REST), the name starts with "=" for the same reason.
// - Skills that share a group are related, so having one earns part credit for another.
const RAW = `
#Programming
JavaScript|js,ecmascript,es6|
TypeScript|ts|
Python||
Java||
=Go|golang|
C++|cpp|
C#|c sharp,csharp|
PHP||
Ruby||
Rust||
Kotlin||mobile-native
=Swift|swiftui|mobile-native
Dart||
Scala||
MATLAB||
SQL|t-sql,pl/sql,plsql|
Bash|shell scripting,shell script|
VBA|excel macros|
#Web and mobile
HTML|html5|
CSS|css3|
Sass|scss|
Tailwind CSS|tailwind,tailwindcss|cssfw
Bootstrap||cssfw
=React|react.js,reactjs|frontend
Next.js|nextjs|frontend
Angular|angularjs,angular.js|frontend
Vue.js|vuejs,=Vue|frontend
Svelte|sveltekit|frontend
Redux|redux toolkit,zustand|
jQuery||
Three.js|threejs,webgl|
Node.js|nodejs,node js,=Node|backend
=Express|express.js,expressjs|backend
NestJS|nest.js|backend
Django||backend
Flask||backend
FastAPI||backend
Spring Boot|spring framework,spring mvc|backend
Laravel||backend
Ruby on Rails|=Rails|backend
ASP.NET|.net core,.net,dotnet|backend
React Native||mobile-cross
Flutter||mobile-cross
Android|android sdk,jetpack compose|mobile-native
iOS|ios development|mobile-native
WordPress|woocommerce,elementor|cms
Shopify||cms
REST API|rest apis,restful,restful api,=REST,api integration,api development|api
GraphQL||api
gRPC||api
WebSockets|websocket,socket.io|
Microservices|microservice|
Responsive design|responsive web,mobile-first|
Web accessibility|wcag,a11y|
Web performance|core web vitals,lighthouse|
#Databases
MySQL|mariadb|sqldb
PostgreSQL|postgres|sqldb
SQL Server|mssql,ms sql|sqldb
SQLite||sqldb
Oracle Database|oracle db,oracle sql|sqldb
MongoDB|mongoose|nosql
DynamoDB||nosql
Firebase|firestore|nosql
Redis||
Elasticsearch|opensearch|
Supabase||sqldb
#Cloud and DevOps
AWS|amazon web services,ec2,aws lambda|cloud
Azure|microsoft azure|cloud
Google Cloud|gcp,google cloud platform|cloud
Cloudflare|cloudflare workers|
Docker|containerization,containers|container
Kubernetes|k8s,helm|container
Terraform|infrastructure as code|iac
Ansible||iac
CI/CD|ci cd,continuous integration,continuous delivery,continuous deployment|cicd
Jenkins||cicd
GitHub Actions|gitlab ci|cicd
Git|github,gitlab,bitbucket,version control|
Linux|ubuntu,unix|
Nginx||
Kafka|rabbitmq,message queue|
Prometheus|grafana,datadog|
#Testing
Unit testing|unit tests,jest,junit,pytest,vitest,mocha|testing
Selenium||e2e
Cypress||e2e
Playwright||e2e
Manual testing|test cases,test plans|testing
Automation testing|test automation,automated testing|testing
API testing|postman|testing
#Data and AI
Machine learning|ml models,scikit-learn,sklearn|ai
Deep learning|neural networks|ai
TensorFlow|keras|dl
PyTorch||dl
NLP|natural language processing|ai
Computer vision|opencv|ai
Generative AI|genai,gen ai,large language models,=LLM,=LLMs|ai
Prompt engineering|prompt design|
RAG|retrieval augmented generation,vector database|
LangChain|llamaindex|
Pandas|numpy|
Data analysis|data analytics,data analyst|
Data visualization|data visualisation,dashboards,dashboarding|
Statistics|statistical analysis,hypothesis testing|
A/B testing|ab testing,split testing|
Power BI|powerbi|bi
Tableau||bi
Looker|looker studio,google data studio|bi
ETL|data pipelines,data pipeline,elt|
Spark|pyspark,apache spark|
Hadoop|hive|
Airflow||
Snowflake||dwh
BigQuery||dwh
Redshift||dwh
#Office tools
=Excel|ms excel,ms-excel,microsoft excel,advanced excel,pivot tables,vlookup|sheets
Google Sheets|google workspace,g suite|sheets
PowerPoint|ms powerpoint,presentations|
MS Office|microsoft office,ms word|
#Design
Figma||uitool
Adobe XD|sketch app|uitool
Photoshop|adobe photoshop|gfx
Illustrator|adobe illustrator|gfx
Canva||gfx
UI design|user interface,ui/ux,ui ux|
UX design|user experience,ux research,user research|
Wireframing|wireframes,prototyping,prototypes|
Design systems|design system|
Video editing|premiere pro,after effects,final cut|
Graphic design|graphic designer|
#Marketing
SEO|search engine optimization,search engine optimisation,on-page,off-page|
SEM|search engine marketing,ppc,pay per click|ads
Google Ads|adwords,google adwords|ads
Meta Ads|facebook ads,instagram ads|ads
Google Analytics|ga4|
Social media marketing|social media,smm|
Content marketing|content strategy,content creation|
Copywriting|content writing,copywriter|
Email marketing|mailchimp,klaviyo|
Digital marketing|performance marketing,growth marketing|
Lead generation|lead gen|
Market research|competitor analysis,competitive analysis|
Marketing automation|hubspot,marketo|
#Sales and support
CRM|zoho crm,zoho,crm software|crm
Salesforce||crm
B2B sales|b2b|
B2C sales|b2c|
Cold calling|outbound calls,telecalling|
Inside sales|field sales|
Negotiation|negotiating|
Account management|key account,client relationship|
Business development|new business|
Customer service|customer support,client support,customer care|
Customer success|customer retention|
Zendesk|freshdesk,intercom|
Sales forecasting|sales pipeline,pipeline management|
#Finance and accounting
Accounting|bookkeeping,book keeping,accountant|
Tally|tally erp,tally prime,tallyprime|acctool
QuickBooks|xero,zoho books|acctool
GST|goods and services tax,gst returns,gst filing,gstr|
TDS|tax deducted at source|
Income tax|direct tax,taxation|
Accounts payable|accounts receivable,ap/ar|
Bank reconciliation|reconciliation,reconciliations|
Financial reporting|financial statements,balance sheet,mis reports,mis reporting|
Financial analysis|financial modeling,financial modelling,financial analyst|
Budgeting|budget planning,forecasting|
Auditing|internal audit,statutory audit|
Payroll|payroll processing|
SAP|sap fico,sap mm,sap sd|erp
ERP|erp software,oracle erp,netsuite|erp
Invoicing|billing|
#HR and admin
Recruitment|recruiting,talent acquisition,recruiter|
Onboarding|employee onboarding|
Employee engagement|employee relations|
HRMS|hris,workday|
Performance management|performance appraisal,appraisals|
Labour law|labor law,pf and esi,statutory compliance|
Data entry|typing speed|
Office administration|administrative support,back office|
#Operations
Project management|project manager,project planning|pm
Product management|product manager,product roadmap|
Agile|scrum,kanban,sprint planning|pm
Jira|confluence,trello,asana|
PMP|prince2|
Supply chain|supply chain management|
Logistics|transportation,dispatch|
Inventory management|inventory control,stock management,inventory|
Procurement|purchasing,vendor sourcing|
Vendor management|supplier management|
Quality assurance|quality control,=QA,=QC|
Six Sigma|lean manufacturing,lean six sigma|
Process improvement|process optimization,process optimisation,=SOP,=SOPs|
AutoCAD|solidworks,catia|cad
Business analysis|business analyst,requirement gathering,requirements gathering|
Risk management|risk assessment|
#Security
Cybersecurity|cyber security,information security,infosec|
OWASP|penetration testing,vulnerability assessment|
OAuth|jwt,=SSO,authentication|
#Teaching and health
Curriculum development|lesson planning,lesson plans|
Classroom management||
Patient care|patient safety|
Medical records|=EHR,=EMR|
#Soft skills
Communication|communication skills,verbal and written|
Leadership|team leadership,team lead,led a team,people management|
Teamwork|collaboration,team player,cross-functional,collaborate,collaborated|
Problem solving|problem-solving,analytical skills,troubleshooting|
Time management|multitasking,prioritization,prioritisation|
Stakeholder management|stakeholders|
Mentoring|coaching,mentored|
Attention to detail|detail-oriented,detail oriented|
`;

function toRegex(term) {
  const exact = term.startsWith("=");
  const text = (exact ? term.slice(1) : term).trim();
  const body = text
    .split(/[\s-]+/)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"))
    .join("[\\s-]+");
  // A trailing full stop is allowed ("Knows React."), but "Node" must not match inside "Node.js".
  // "Go" is also a verb, as in "go to market" or "go live".
  const after = text === "Go" ? "(?![\\s-]+(?:to|the|live|above|beyond|through|ahead)\\b)"
    : /^react$/i.test(text) ? "(?![\\s-]+[Nn]ative\\b)" // React Native is its own entry.
    : "";
  return { source: `(?<![A-Za-z0-9+#.])${body}(?![A-Za-z0-9+#]|\\.[A-Za-z])${after}`, exact };
}

function build() {
  const skills = [];
  let category = "";
  for (const line of RAW.split("\n")) {
    if (!line.trim()) continue;
    if (line.startsWith("#")) { category = line.slice(1).trim(); continue; }
    const [rawName, aliasText = "", group = ""] = line.split("|");
    const terms = [rawName, ...aliasText.split(",").filter(Boolean)].map(toRegex);
    const make = (list, flags) => (list.length ? new RegExp(list.map((t) => t.source).join("|"), flags) : null);
    skills.push({
      name: rawName.replace(/^=/, "").trim(),
      category,
      group: group.trim(),
      soft: category === "Soft skills",
      loose: make(terms.filter((t) => !t.exact), "gi"),
      exact: make(terms.filter((t) => t.exact), "g"),
    });
  }
  return skills;
}

export const SKILLS = build();

/** Every place a skill appears in the text, as [start, end] pairs. */
export function findSkill(skill, text) {
  const hits = [];
  for (const re of [skill.loose, skill.exact]) {
    if (!re) continue;
    for (const m of text.matchAll(re)) hits.push([m.index, m.index + m[0].length]);
  }
  return hits.sort((a, b) => a[0] - b[0]);
}
