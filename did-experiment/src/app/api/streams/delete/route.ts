import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(request: NextRequest) {
    try {
        const { agentId, streamId, apiKey } = await request.json();

        if (!agentId || !streamId || !apiKey) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        const encodedKey = Buffer.from(apiKey).toString('base64');

        const response = await fetch(`https://api.d-id.com/agents/${agentId}/streams/${streamId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Basic ${encodedKey}`,
            },
        });

        if (!response.ok) {
            const data = await response.json();
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
