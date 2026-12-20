import os

import requests
from dotenv import load_dotenv

load_dotenv()


def send_telegram_message(text: str) -> bool:
    """Telegram Bot API ko POST request bhejkar message send karta hai.

    Returns True if sent successfully, False if unconfigured or failed.
    """
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    if (
        not token
        or not chat_id
        or token.startswith("your_")
        or chat_id.startswith("your_")
    ):
        # Credentials set na hon to app crash na ho
        return False

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
    }

    try:
        response = requests.post(url, json=payload, timeout=8)
        response.raise_for_status()
        return True
    except requests.RequestException as err:
        print(f"[Telegram] Failed to send notification: {err}")
        return False
