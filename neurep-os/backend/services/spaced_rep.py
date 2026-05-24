from datetime import datetime, timedelta


def sm2_update(
    ease_factor: float,
    interval_days: int,
    repetitions: int,
    quality: int,  # 0–5: 0-2 fail, 3 hard, 4 good, 5 perfect
) -> tuple[float, int, int, datetime]:
    """
    SM-2 algorithm. Returns (new_ease_factor, new_interval, new_repetitions, next_review_datetime).
    """
    if quality < 3:
        repetitions = 0
        interval_days = 1
    else:
        if repetitions == 0:
            interval_days = 1
        elif repetitions == 1:
            interval_days = 6
        else:
            interval_days = round(interval_days * ease_factor)
        repetitions += 1

    ease_factor = ease_factor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
    ease_factor = max(1.3, ease_factor)

    next_review = datetime.utcnow() + timedelta(days=interval_days)
    return ease_factor, interval_days, repetitions, next_review


QUALITY_LABELS = {
    0: "Blackout",
    1: "Incorrect, remembered on seeing",
    2: "Incorrect, easy recall",
    3: "Correct, with difficulty",
    4: "Correct, after hesitation",
    5: "Perfect recall",
}
