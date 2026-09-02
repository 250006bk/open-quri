"""create_openai_model のテスト"""

from pydantic_ai.models.openai import OpenAIChatModel

from quri_chat_core.domain.model_policy import ModelPolicy
from quri_chat_core.infrastructure.agent_factory import create_openai_model
from quri_chat_core.infrastructure.config import OpenAICredentials


class TestCreateOpenAIModel:
    def test_thinking無効時はreasoning_effort設定を持たないモデルを返す(self) -> None:
        policy = ModelPolicy(answer_agent_model_name="gpt-5.4", enable_thinking=False)

        model = create_openai_model(policy, OpenAICredentials(api_key="sk-test"))

        assert isinstance(model, OpenAIChatModel)
        assert model.settings is None

    def test_thinking有効時はopenai_reasoning_effortをmodel_settingsへ反映する(self) -> None:
        policy = ModelPolicy(
            answer_agent_model_name="gpt-5.4",
            enable_thinking=True,
            thinking_effort="low",
        )

        model = create_openai_model(policy, OpenAICredentials(api_key="sk-test"))

        assert isinstance(model, OpenAIChatModel)
        assert model.settings == {"openai_reasoning_effort": "low"}
