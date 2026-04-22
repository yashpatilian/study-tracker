'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { calculateNextReview } from '@/lib/fsrs';
import { ChevronLeft } from 'lucide-react';

interface Flashcard {
  id: string;
  topic_id: string;
  question: string;
  answer: string;
  fsrs_state: {
    difficulty: number;
    stability: number;
    retrievability: number;
  };
  next_review_at: string | null;
}

export default function FlashcardReviewPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params.id as string;
  const supabase = createClient();

  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviewedCount, setReviewedCount] = useState(0);

  useEffect(() => {
    fetchDueCards();
  }, []);

  const fetchDueCards = async () => {
    try {
      const { data } = await supabase
        .from('flashcards')
        .select('*')
        .eq('topic_id', topicId)
        .order('created_at');

      if (!data) {
        setLoading(false);
        return;
      }

      const now = new Date();
      const dueCards = data.filter((card) => {
        if (!card.next_review_at) return true;
        return new Date(card.next_review_at) <= now;
      });

      setFlashcards(dueCards);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching cards:', err);
      setLoading(false);
    }
  };

  const rateCard = async (rating: 1 | 2 | 3 | 4 | 5) => {
    const card = flashcards[currentIndex];
    if (!card) return;

    try {
      const now = new Date();
      const elapsedMs = card.next_review_at
        ? now.getTime() - new Date(card.next_review_at).getTime()
        : 0;
      const elapsedDays = Math.max(0, Math.ceil(elapsedMs / (1000 * 60 * 60 * 24)));

      const { nextState, nextReviewDays } = calculateNextReview(
        card.fsrs_state,
        rating,
        elapsedDays
      );

      const nextReviewAt = new Date();
      nextReviewAt.setDate(nextReviewAt.getDate() + nextReviewDays);

      await supabase
        .from('flashcards')
        .update({
          fsrs_state: nextState,
          next_review_at: nextReviewAt.toISOString(),
        })
        .eq('id', card.id);

      await supabase.from('flashcard_reviews').insert([
        {
          flashcard_id: card.id,
          rating,
          reviewed_at: now.toISOString(),
          elapsed_days: elapsedDays,
        },
      ]);

      setIsFlipped(false);
      setReviewedCount((prev) => prev + 1);

      if (currentIndex < flashcards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        // All cards reviewed
        setTimeout(() => {
          router.push('/flashcards');
        }, 1500);
      }
    } catch (err) {
      console.error('Error rating card:', err);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading cards...</div>;
  }

  if (flashcards.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">No cards due for review!</p>
        <button
          onClick={() => router.push('/flashcards')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        >
          <ChevronLeft size={20} />
          Back to Flashcards
        </button>
      </div>
    );
  }

  const card = flashcards[currentIndex];
  const progress = ((currentIndex + 1) / flashcards.length) * 100;

  const getRatingColor = (rating: 1 | 2 | 3 | 4 | 5) => {
    const colors: Record<number, string> = {
      1: 'bg-red-600 hover:bg-red-700',
      2: 'bg-orange-600 hover:bg-orange-700',
      3: 'bg-yellow-600 hover:bg-yellow-700',
      4: 'bg-blue-600 hover:bg-blue-700',
      5: 'bg-green-600 hover:bg-green-700',
    };
    return colors[rating] || 'bg-gray-600';
  };

  const getRatingLabel = (rating: 1 | 2 | 3 | 4 | 5) => {
    const labels: Record<number, string> = {
      1: 'Again',
      2: 'Hard',
      3: 'Good',
      4: 'Easy',
      5: 'Very Easy',
    };
    return labels[rating] || '';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => router.push('/flashcards')}
          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700"
        >
          <ChevronLeft size={20} />
          Back
        </button>
        <h2 className="text-2xl font-bold text-gray-900">
          Card {currentIndex + 1} of {flashcards.length}
        </h2>
        <div className="text-sm text-gray-600">
          Reviewed: {reviewedCount}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2 mb-8">
        <div
          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Card Display */}
      <div className="mb-8">
        <div
          className="bg-white rounded-lg shadow-lg p-12 min-h-64 flex flex-col items-center justify-center cursor-pointer hover:shadow-xl transition"
          onClick={() => setIsFlipped(!isFlipped)}
        >
          <p className="text-sm text-gray-600 mb-8 uppercase tracking-wider font-semibold">
            {isFlipped ? 'Answer' : 'Question'}
          </p>

          <p className="text-2xl text-center text-gray-900 mb-8">
            {isFlipped ? card.answer : card.question}
          </p>

          <p className="text-sm text-gray-500">
            Click to {isFlipped ? 'show question' : 'show answer'}
          </p>
        </div>
      </div>

      {/* Rating Buttons */}
      {isFlipped && (
        <div className="grid grid-cols-5 gap-3">
          {([1, 2, 3, 4, 5] as const).map((rating) => (
            <button
              key={rating}
              onClick={() => rateCard(rating)}
              className={`py-4 px-3 text-white font-medium rounded-lg transition ${getRatingColor(rating)}`}
            >
              <div className="text-lg">{getRatingLabel(rating)}</div>
              <div className="text-xs mt-1 opacity-80">{rating}</div>
            </button>
          ))}
        </div>
      )}

      {!isFlipped && (
        <p className="text-center text-gray-600">
          Click the card to reveal the answer
        </p>
      )}
    </div>
  );
}
