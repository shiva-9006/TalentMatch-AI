"""Vercel entry point. Only run the temporary portfolio sandbox here."""
import os

os.environ["PUBLIC_DEMO"] = "1"
from main import app
