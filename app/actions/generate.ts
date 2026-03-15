"use server";

import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { PromptTemplate } from "@langchain/core/prompts";
import { createClient } from "@/lib/supabase/server";

export async function generateApiDocsAndTests(inputCode: string) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY가 설정되지 않았습니다.");
    }

    // Initialize LangChain Gemini model (using a robust model for coding tasks)
    const model = new ChatGoogleGenerativeAI({
      apiKey: process.env.GEMINI_API_KEY,
      modelName: "gemini-2.5-flash", // Changed to gemini-1.5-pro to fix 404 error
      temperature: 0.2, // Low temperature for deterministic, technical output
    });

    // 1. API Documentation Generation Prompt
    const docPromptTemplate = `당신은 전 세계에서 가장 꼼꼼한 시니어 테크니컬 라이터입니다.
제공된 코드를 분석하여 완벽한 API 명세서를 작성하세요.

[분석 및 문서화 규칙]
- 응답은 반드시 마크다운(Markdown) 포맷으로 작성하세요.
- 각 API 엔드포인트에 대해 다음 항목을 포함하세요:
  1. **Endpoint & Method**: 명확하게 표시 (예: \`GET /api/users\`)
  2. **Description**: API의 역할 요약
  3. **요청 정보 표** (반드시 Table 형식으로 작성):
     - Request Header
     - Path Variables
     - Query Parameters
     - Request Body Schema (각 필드의 타입, 필수 여부, 설명 포함)
  4. **응답 케이스** (JSON 본문 예시 포함):
     - 성공 응답: 200 OK 등
     - 에러 상황 응답: 발생 가능한 에러 (400, 401, 404, 500 등)와 해당 메시지 형식

[사용자 입력 코드]
{input_code}

위 규칙에 따라 API 명세서만 바로 출력하세요. 인사말이나 다른 텍스트는 제외하세요.`;

    const docPrompt = PromptTemplate.fromTemplate(docPromptTemplate);
    const docChain = docPrompt.pipe(model);


    // 2. Test Code Generation Prompt
    const testPromptTemplate = `당신은 전 세계에서 가장 꼼꼼한 시니어 QA 엔지니어입니다.
제공된 코드를 분석하여 백엔드 API를 검증할 수 있는 실행 가능한 통합/E2E 테스트 코드를 작성하세요.

[분석 및 테스트 코드 작성 규칙]
- 응답은 반드시 마크다운 코드 블록(\`\`\`언어 ... \`\`\`)으로 작성하세요.
- **테스트 프레임워크 최적화**: 사용자가 입력한 코드의 언어 및 프레임워크를 자동 판별하여 환경에 맞는 코드를 작성하세요.
  - Python 코드인 경우: \`Pytest\`와 \`httpx\` 또는 \`requests\`(혹은 프레임워크 내장 TestClient)를 활용
  - JavaScript/TypeScript 코드인 경우: \`Jest\`와 \`supertest\`를 활용
- **테스트 범위**: 
  - 현실적인 Mock 데이터 설정을 포함하세요.
  - 성공(200) 케이스뿐만 아니라, 발생 가능한 에러 상황(400, 404, 500 등 Validate/Auth/Not Found)에 대한 검증 로직도 반드시 포함하세요.

[사용자 입력 코드]
{input_code}

위 규칙에 따라 해당 언어에 맞는 실행 가능한 완전한 형태의 테스트 코드만 바로 출력하세요. 인사말이나 부가 설명은 모두 제외하세요.`;

    const testPrompt = PromptTemplate.fromTemplate(testPromptTemplate);
    const testChain = testPrompt.pipe(model);

    // Call the model concurrently for both doc and test generation
    const [docResult, testResult] = await Promise.all([
      docChain.invoke({ input_code: inputCode }),
      testChain.invoke({ input_code: inputCode }),
    ]);

    const docContent = String(docResult.content);
    const testContent = String(testResult.content);

    // 3. Save to Supabase DB
    let dbError = null;
    try {
      const supabase = await createClient();
      
      // 제목의 첫 30자 정도를 추출하여 title로 사용 (첫 줄에 엔트포인트나 주석이 있을 확률이 높으므로)
      const title = inputCode.trim().split('\n')[0].substring(0, 30).trim() || 'Untitled API';

      const { error } = await supabase
        .from('api_docs')
        .insert({
          title: title,
          input_content: inputCode,
          doc_result: docContent,
          test_result: testContent,
          // user_id is omitted assuming RLS might be disabled or auth is not fully hooked up in UI yet.
          // If auth is required, we should ensure the user is logged in first. For this SaaS MVP demo, 
          // we assume the table RLS allows inserts if user_id is null, or we skip auth for now.
          // *Note: In Step 2 the instructions added references auth.users(id). If RLS blocks this, 
          // we might need to adjust DB rules or implement auth.*
        });

      if (error) {
         console.error("Supabase Insert Error:", error);
         dbError = error.message;
      }
    } catch (dbEx) {
      console.error("Supabase Client Error:", dbEx);
      dbError = "DB connection failed.";
    }

    return {
      success: true,
      doc: docContent,
      test: testContent,
      dbWarning: dbError ? `결과는 생성되었으나 저장에 실패했습니다: ${dbError}` : undefined
    };
  } catch (error) {
    console.error("AI Generation Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.",
    };
  }
}

