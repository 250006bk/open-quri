"""実 API を呼ばずに OpenAI Responses API の要求を受け、台本どおりのストリームを返す偽のサーバ"""

import json
from collections.abc import Iterator
from typing import Any

import httpx
from openai import AsyncOpenAI
from pydantic_ai.providers.openai import OpenAIProvider

# 1 回の要求に返す出力 item の並び。Responses API の response.output の要素と同じ形
type ResponseTurn = list[dict[str, Any]]


def reasoning_item(item_id: str) -> dict[str, Any]:
    """要約を求めていない推論の item。中身は暗号化されて返る。"""
    return {
        "type": "reasoning",
        "id": item_id,
        "summary": [],
        "encrypted_content": "encrypted-reasoning",
    }


def function_call_item(call_id: str, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": "function_call",
        "id": f"fc_{call_id}",
        "call_id": call_id,
        "name": name,
        "arguments": json.dumps(arguments),
        "status": "completed",
    }


def message_item(item_id: str, text: str) -> dict[str, Any]:
    return {
        "type": "message",
        "id": item_id,
        "role": "assistant",
        "status": "completed",
        "content": [{"type": "output_text", "text": text, "annotations": []}],
    }


class FakeResponsesApi:
    """要求の本文を記録し、turns を 1 要求に 1 つずつ SSE で返す。"""

    def __init__(self, model_name: str, turns: list[ResponseTurn]) -> None:
        self._model_name = model_name
        self._turns = iter(turns)
        self.requests: list[httpx.Request] = []

    def provider(self) -> OpenAIProvider:
        client = AsyncOpenAI(
            api_key="sk-test",
            http_client=httpx.AsyncClient(transport=httpx.MockTransport(self._handle)),
        )
        return OpenAIProvider(openai_client=client)

    def request_bodies(self) -> list[dict[str, Any]]:
        return [json.loads(request.content) for request in self.requests]

    def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.url.path != "/v1/responses":
            # gpt-5.6-luna がツールつきの Chat Completions を 400 で断るのに合わせ、Responses API 以外への要求は断る
            return httpx.Response(400, json={"error": {"message": "unexpected endpoint"}})
        output = next(self._turns)
        body = "".join(
            f"event: {event['type']}\ndata: {json.dumps(event)}\n\n"
            for event in self._events(output)
        )
        return httpx.Response(
            200, headers={"content-type": "text/event-stream"}, content=body.encode()
        )

    def _events(self, output: ResponseTurn) -> Iterator[dict[str, Any]]:
        response = {
            "id": "resp_test",
            "object": "response",
            "created_at": 0,
            "model": self._model_name,
            "status": "in_progress",
            "output": [],
            "parallel_tool_calls": True,
            "tool_choice": "auto",
            "tools": [],
        }
        yield {"type": "response.created", "sequence_number": 0, "response": response}
        for index, item in enumerate(output):
            yield {
                "type": "response.output_item.added",
                "sequence_number": 0,
                "output_index": index,
                "item": item,
            }
            if item["type"] == "message":
                yield {
                    "type": "response.output_text.delta",
                    "sequence_number": 0,
                    "item_id": item["id"],
                    "output_index": index,
                    "content_index": 0,
                    "delta": item["content"][0]["text"],
                    "logprobs": [],
                }
            yield {
                "type": "response.output_item.done",
                "sequence_number": 0,
                "output_index": index,
                "item": item,
            }
        yield {
            "type": "response.completed",
            "sequence_number": 0,
            "response": response
            | {
                "status": "completed",
                "output": output,
                "usage": {
                    "input_tokens": 10,
                    "input_tokens_details": {"cached_tokens": 0},
                    "output_tokens": 5,
                    "output_tokens_details": {"reasoning_tokens": 0},
                    "total_tokens": 15,
                },
            },
        }
