from __future__ import annotations

import math


class ContentAnalyzer:
    def cosine_similarity(self, vec_a: dict[str, float], vec_b: dict[str, float]) -> float:
        keys = set(vec_a.keys()) | set(vec_b.keys())
        dot = sum(vec_a.get(k, 0.0) * vec_b.get(k, 0.0) for k in keys)
        norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
        norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    def content_to_genre_vector(self, content: dict) -> dict[str, float]:
        return {g.lower().strip(): 1.0 for g in content.get("generos", [])}

    def compute_score(self, content: dict, user_genre_vector: dict[str, float]) -> tuple[float, list[str]]:
        content_vector = self.content_to_genre_vector(content)
        matching = sorted(
            [g for g in content_vector if user_genre_vector.get(g, 0) > 0],
            key=lambda g: user_genre_vector[g],
            reverse=True,
        )
        score = self.cosine_similarity(user_genre_vector, content_vector)
        return score, matching
