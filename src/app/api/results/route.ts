import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const modelId = searchParams.get('modelId');
  const testType = searchParams.get('testType');
  const status = searchParams.get('status');

  try {
    const where: any = {};
    if (modelId) where.modelId = modelId;
    if (testType) where.testType = testType;
    if (status) where.status = status;

    const results = await prisma.benchmarkResult.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return NextResponse.json({ results });
  } catch (error: any) {
    console.error('Error fetching benchmark results:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch benchmark results' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    await prisma.benchmarkResult.deleteMany({});
    return NextResponse.json({ success: true, message: 'All benchmark history deleted' });
  } catch (error: any) {
    console.error('Error deleting benchmark results:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete benchmark results' },
      { status: 500 }
    );
  }
}
