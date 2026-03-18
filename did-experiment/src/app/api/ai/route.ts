import { NextRequest, NextResponse } from 'next/server';
import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage, AIMessage } from "@langchain/core/messages";

export async function POST(request: NextRequest) {
    try {
        const { message, history, openAIKey } = await request.json();

        if (!message) {
            return NextResponse.json({ error: 'Message is required' }, { status: 400 });
        }

        if (!openAIKey) {
            return NextResponse.json({ error: 'OpenAI API Key is required' }, { status: 400 });
        }

        const chat = new ChatOpenAI({
            apiKey: openAIKey,
            modelName: "gpt-4o", // or gpt-3.5-turbo
            temperature: 0.7,
        });

        // Construct messages history
        const messages = [
            new SystemMessage("You are a professional interviewer. Your goal is to assess the candidate's qualifications. Keep your responses concise (under 2 sentences) and engaging so the video avatar can speak them naturally."),
            ...(history || []).map((msg: any) => 
                msg.role === 'user' ? new HumanMessage(msg.content) : new AIMessage(msg.content)
            ),
            new HumanMessage(message)
        ];

        const response = await chat.invoke(messages);

        return NextResponse.json({ 
            response: response.content 
        });

    } catch (error: any) {
        console.error('AI Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
