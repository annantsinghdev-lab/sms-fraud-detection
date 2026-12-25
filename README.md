# SMS Fraud Detection

A web app that checks whether an SMS is legitimate, spam or smishing (SMS phishing). It combines a scikit-learn text classifier with five LLM agents, then explains the final risk rating in plain language.

![Analyzer page](docs/analyzer.png)

## Features

- **Three detection modes:** classifier only, LLM agents only, or both
- **Indian language support:** detects the message language and translates it to English for the classifier, while the agents also see the original text
- **Sender history:** earlier checks for the same phone number are stored in Supabase and used as evidence
- **Explained results:** each agent returns a score, signals and reasoning
- **Integrations:** webhook endpoints for SMS and WhatsApp (Twilio) and for Gmail
- **User feedback:** users can mark a result as right or wrong

**Stack:** Next.js, TypeScript, Tailwind CSS, FastAPI, scikit-learn, Groq, Supabase, Render.

## How it works

```mermaid
flowchart LR
  A[SMS text] --> B[Detect language and translate]
  B --> C[ML service<br/>FastAPI + scikit-learn]
  B --> D[LLM agents<br/>Groq]
  H[(Sender history<br/>Supabase)] --> D
  C --> E[Decision engine]
  D --> E
  E --> F[Risk: low, medium or high<br/>with an explanation]
```

| Agent | What it looks at |
|---|---|
| Content | Urgency, fear, authority pressure and fake rewards |
| Link | Spoofed domains, lookalikes and URL shorteners |
| Sender | Claimed brand and signs of impersonation |
| Context | Timing, frequency and whether the message was expected |
| History | Earlier results for the same sender |

The agents run one after another with a pause between them, to stay inside the Groq free tier's token limit. A full analysis therefore takes longer than classifier-only mode. If the ML service is down, the decision is made from the agents alone.

## The classifier

The deployed model, `ml_service/spam_detection_model.pkl`, is a TF-IDF (1 to 3-grams) and Logistic Regression pipeline with balanced class weights. It predicts `ham`, `spam` or `smishing`.

[sms_fraud_detection.ipynb](sms_fraud_detection.ipynb) holds the model comparison, on 5,971 messages (81% ham) with an 80/20 split:

| Model | Test accuracy |
|---|---|
| Naive Bayes + TF-IDF | 92.3% |
| Logistic Regression + TF-IDF | 93.2% |
| Random Forest + word counts | 93.7% |
| SVM + TF-IDF | 94.0% |
| **Logistic Regression + TF-IDF, tuned** | **94.4%** |

Accuracy alone flatters the model, because most messages are ham. For the tuned model, F1 was 0.98 on ham, 0.86 on smishing and 0.73 on spam.

These figures describe the notebook's models. The deployed model is a later version, trained after merging duplicate labels such as `Smishing` and `smishing`, and its own test scores are not recorded here yet.

## Run it locally

You need Python 3.11, Node.js 22, a [Groq](https://console.groq.com/) API key and a [Supabase](https://supabase.com/) project.

**1. ML service**

```bash
cd ml_service
python3.11 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --port 8000
```

**2. Web app**, in a second terminal. Create `frontend/.env.local`:

```
ML_SERVICE_URL=http://localhost:8000
GROQ_API_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. To use other Groq models, set `AGENT_MODEL`, `DECISION_MODEL` and `TRANSLATION_MODEL`.

Sender history is saved in a `fraud_checks` table and user feedback in a `feedback` table. Their columns are listed in [supabase.ts](frontend/lib/supabase.ts) and [feedback/route.ts](frontend/app/api/feedback/route.ts).

## API

The ML service also works on its own:

```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"text": "Free iPhone! Text STOP to unsubscribe. Limited time offer!"}'
```

| Endpoint | What it does |
|---|---|
| `POST /predict` (ML service) | Classifies one message |
| `POST /api/analyze` | Runs the full analysis |
| `GET /api/reputation?phone=...` | Summarises earlier checks for a number |
| `POST /api/feedback` | Saves whether a result was right |

## Deployment

[render.yaml](render.yaml) deploys both services on Render. [DEPLOYMENT.md](frontend/DEPLOYMENT.md) describes the alternative of hosting the web app on Vercel.

## Project structure

```
frontend/     Next.js app: UI, LLM agents, webhooks
ml_service/   FastAPI service and the trained model
scripts/      Multilingual test script
sms_fraud_detection.ipynb   Data exploration and model comparison
```
