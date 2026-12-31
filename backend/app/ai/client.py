import os

from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam
from pydantic import BaseModel

BASE_URL = "https://openrouter.ai/api/v1"
MODEL = "z-ai/glm-5.3:free"


def ask[T: BaseModel](
    messages: list[ChatCompletionMessageParam], response_format: type[T]
) -> T:
    """Send messages to the AI and return its answer as the given model."""
    # The board is locked while waiting, so limit the total to about 90 seconds.
    client = OpenAI(
        base_url=BASE_URL,
        api_key=os.environ["OPENROUTER_API_KEY"],
        timeout=45,
        max_retries=1,
    )
    try:
        completion = client.chat.completions.parse(
            model=MODEL,
            messages=messages,
            response_format=response_format,
            # Only use providers that support Structured Outputs.
            extra_body={"provider": {"require_parameters": True}},
        )
        answer = completion.choices[0].message.parsed
    except (TypeError, IndexError) as error:
        # OpenRouter can report a provider's failure as a success without choices,
        # which the SDK does not handle.
        raise ValueError("The AI did not return an answer") from error
    if answer is None:
        raise ValueError("The AI did not return a structured answer")
    return answer
