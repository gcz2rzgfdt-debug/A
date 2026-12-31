(() => {
  'use strict';

  const STORAGE_KEY = 'wordnote-v1';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  let words = loadWords();
  let activeWordId = null;
  let exam = null;
  let toastTimer = null;

  function loadWords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && typeof item.id === 'string' &&
        typeof item.word === 'string' && typeof item.meaning === 'string')
        .map(item => ({ id: item.id, word: item.word, meaning: item.meaning,
          memo: typeof item.memo === 'string' ? item.memo : '' }));
    } catch (error) {
      console.error('단어 데이터를 불러오지 못했습니다.', error);
      return [];
    }
  }

  function persistWords() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
      return true;
    } catch (error) {
      console.error('단어 데이터를 저장하지 못했습니다.', error);
      showToast('저장 공간에 문제가 있어 저장하지 못했어요.');
      return false;
    }
  }

  function makeId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function updateCounts() {
    $('#heroWordCount').textContent = words.length;
    $('#navWordCount').textContent = words.length;
    $('#listSummary').textContent = `총 ${words.length}개`;
  }

  function renderWords() {
    updateCounts();
    const query = $('#searchInput').value.trim().toLocaleLowerCase();
    const filtered = words.filter(item =>
      item.word.toLocaleLowerCase().includes(query) ||
      item.meaning.toLocaleLowerCase().includes(query)
    );
    $('#resultCount').textContent = `${filtered.length}개 표시`;
    $('#wordList').innerHTML = filtered.map(item => `
      <div class="word-row">
        <button class="word-main" type="button" data-open-word="${escapeHTML(item.id)}">
          ${escapeHTML(item.word)}${item.memo ? '<span class="memo-indicator" title="메모 있음">✎</span>' : ''}
        </button>
        <span class="word-meaning">${escapeHTML(item.meaning)}</span>
        <button class="row-more" type="button" data-open-word="${escapeHTML(item.id)}" aria-label="${escapeHTML(item.word)} 상세 보기">···</button>
      </div>`).join('');
    $('#emptyState').classList.toggle('hidden', words.length !== 0);
    $('#noSearchState').classList.toggle('hidden', words.length === 0 || filtered.length !== 0);
    $('#wordList').classList.toggle('hidden', filtered.length === 0);
  }

  function renderExamWords() {
    $('#examWordList').innerHTML = words.map(item => `
      <label class="exam-word-item">
        <input type="checkbox" data-exam-word="${escapeHTML(item.id)}" checked>
        <strong>${escapeHTML(item.word)}</strong>
        <span>${escapeHTML(item.meaning)}</span>
      </label>`).join('');
    $('#examEmpty').classList.toggle('hidden', words.length !== 0);
    $('#examWordList').classList.toggle('hidden', words.length === 0);
    updateSelectedCount();
  }

  function selectedIds() {
    return $$('[data-exam-word]:checked').map(input => input.dataset.examWord);
  }

  function updateSelectedCount() {
    const count = selectedIds().length;
    $('#selectedCount').textContent = `${count}개 선택`;
  }

  function switchView(viewId) {
    $$('.view').forEach(view => view.classList.toggle('active', view.id === viewId));
    $$('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.view === viewId));
    if (viewId === 'examSetupView') renderExamWords();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openWord(id) {
    const item = words.find(word => word.id === id);
    if (!item) return;
    activeWordId = id;
    $('#modalWord').textContent = item.word;
    $('#modalMeaning').textContent = item.meaning;
    $('#memoInput').value = item.memo;
    $('#modalMessage').textContent = '';
    $('#detailModal').classList.remove('hidden');
    $('#memoInput').focus();
  }

  function closeModal() {
    $('#detailModal').classList.add('hidden');
    activeWordId = null;
  }

  function addWord(event) {
    event.preventDefault();
    const word = $('#wordInput').value.trim();
    const meaning = $('#meaningInput').value.trim();
    const message = $('#addMessage');
    message.textContent = '';
    if (!word || !meaning) {
      message.textContent = '영어 단어와 한글 뜻을 모두 입력해 주세요.';
      return;
    }
    const duplicate = words.some(item => item.word.toLocaleLowerCase() === word.toLocaleLowerCase());
    if (duplicate) {
      message.textContent = '이미 등록된 단어예요. 기존 단어를 확인해 주세요.';
      return;
    }
    words.push({ id: makeId(), word, meaning, memo: '' });
    if (!persistWords()) {
      words.pop();
      return;
    }
    $('#addForm').reset();
    message.style.color = 'var(--green)';
    message.textContent = '단어가 단어장에 등록되었어요.';
    renderWords();
    renderExamWords();
    $('#wordInput').focus();
  }

  function saveMemo() {
    const item = words.find(word => word.id === activeWordId);
    if (!item) return;
    item.memo = $('#memoInput').value.trim();
    if (!persistWords()) return;
    renderWords();
    closeModal();
    showToast('메모를 저장했어요.');
  }

  function deleteWord() {
    const item = words.find(word => word.id === activeWordId);
    if (!item) return;
    if (!window.confirm(`'${item.word}' 단어를 삭제할까요?\n삭제한 단어와 메모는 복구할 수 없어요.`)) return;
    const oldWords = words;
    words = words.filter(word => word.id !== activeWordId);
    if (!persistWords()) {
      words = oldWords;
      return;
    }
    closeModal();
    renderWords();
    renderExamWords();
    showToast('단어를 삭제했어요.');
  }

  function shuffle(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function buildQuestionOptions(answer, scope) {
    const unique = new Map();
    // 우선 시험 범위 안의 다른 단어 뜻을 사용하고, 부족하면 전체 단어장에서 보충한다.
    [...scope.filter(item => item.id !== answer.id),
      ...words.filter(item => item.id !== answer.id && !scope.some(s => s.id === item.id))]
      .forEach(item => {
        const key = item.meaning.trim().toLocaleLowerCase();
        if (key && key !== answer.meaning.trim().toLocaleLowerCase() && !unique.has(key)) {
          unique.set(key, item.meaning);
        }
      });
    const distractors = shuffle([...unique.values()]).slice(0, 3);
    return shuffle([answer.meaning, ...distractors]);
  }

  function startExam(ids) {
    const scope = ids.map(id => words.find(item => item.id === id)).filter(Boolean);
    if (!scope.length) {
      $('#examSetupMessage').textContent = '시험에 출제할 단어를 한 개 이상 선택해 주세요.';
      return;
    }
    exam = {
      scope: shuffle(scope),
      index: 0,
      selected: null,
      checked: false,
      correct: 0,
      wrong: 0,
      currentOptions: []
    };
    $('#examSetupMessage').textContent = '';
    $('#questionCard').classList.remove('hidden');
    $('#examResult').classList.add('hidden');
    switchView('examView');
    renderQuestion();
  }

  function renderQuestion() {
    const item = exam.scope[exam.index];
    exam.selected = null;
    exam.checked = false;
    exam.currentOptions = buildQuestionOptions(item, exam.scope);
    const number = exam.index + 1;
    const total = exam.scope.length;
    $('#questionNumber').textContent = `QUESTION ${String(number).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    $('#progressPercent').textContent = `${Math.round((exam.index / total) * 100)}%`;
    $('#progressBar').style.width = `${(exam.index / total) * 100}%`;
    $('#questionWord').textContent = item.word;
    $('#optionsList').innerHTML = exam.currentOptions.map((option, index) => `
      <button type="button" class="option-btn" data-option-index="${index}">
        <span class="option-index">${index + 1}</span>${escapeHTML(option)}
      </button>`).join('');
    $('#answerFeedback').className = 'answer-feedback hidden';
    $('#answerFeedback').textContent = '';
    $('#answerHint').textContent = '선지를 선택한 뒤 정답을 확인해 주세요.';
    $('#checkAnswerBtn').classList.remove('hidden');
    $('#checkAnswerBtn').disabled = true;
    $('#nextQuestionBtn').classList.add('hidden');
  }

  function chooseOption(index) {
    if (exam.checked) return;
    exam.selected = index;
    $$('[data-option-index]').forEach((button, buttonIndex) =>
      button.classList.toggle('selected', buttonIndex === index));
    $('#checkAnswerBtn').disabled = false;
  }

  function checkAnswer() {
    if (exam.selected === null || exam.checked) return;
    exam.checked = true;
    const item = exam.scope[exam.index];
    const chosen = exam.currentOptions[exam.selected];
    const isCorrect = chosen === item.meaning;
    if (isCorrect) exam.correct++; else exam.wrong++;

    $$('[data-option-index]').forEach((button, index) => {
      button.disabled = true;
      if (exam.currentOptions[index] === item.meaning) button.classList.add('correct');
      if (index === exam.selected && !isCorrect) button.classList.add('incorrect');
    });

    const feedback = $('#answerFeedback');
    feedback.classList.remove('hidden');
    feedback.classList.toggle('wrong', !isCorrect);
    const memoText = item.memo
      ? `<div class="feedback-memo">${escapeHTML(item.memo)}</div>`
      : '<div class="feedback-memo">아직 저장된 메모가 없어요.</div>';
    feedback.innerHTML = `<div class="feedback-title">${isCorrect ? '✓ 정답이에요!' : '✕ 아쉬워요. 정답은 ' + escapeHTML(item.meaning) + ' 입니다.'}</div>${memoText}`;
    $('#answerHint').textContent = isCorrect ? '정답을 확인하고 메모도 읽어 보세요.' : '정답과 메모를 확인한 뒤 다음 문제로 넘어가세요.';
    $('#checkAnswerBtn').classList.add('hidden');
    $('#nextQuestionBtn').classList.remove('hidden');
    $('#nextQuestionBtn').textContent = exam.index === exam.scope.length - 1 ? '결과 보기 →' : '다음 문제 →';
    $('#progressPercent').textContent = `${Math.round(((exam.index + 1) / exam.scope.length) * 100)}%`;
    $('#progressBar').style.width = `${((exam.index + 1) / exam.scope.length) * 100}%`;
  }

  function nextQuestion() {
    if (!exam || !exam.checked) return;
    if (exam.index < exam.scope.length - 1) {
      exam.index++;
      renderQuestion();
    } else {
      showResults();
    }
  }

  function showResults() {
    $('#questionCard').classList.add('hidden');
    $('#examResult').classList.remove('hidden');
    $('#resultTotal').textContent = exam.scope.length;
    $('#resultCorrect').textContent = exam.correct;
    $('#resultWrong').textContent = exam.wrong;
  }

  function retryExam() {
    const ids = exam.scope.map(item => item.id);
    startExam(ids);
  }

  $('#addForm').addEventListener('submit', addWord);
  $('#searchInput').addEventListener('input', renderWords);
  $('#wordList').addEventListener('click', event => {
    const button = event.target.closest('[data-open-word]');
    if (button) openWord(button.dataset.openWord);
  });
  $$('.tab').forEach(tab => tab.addEventListener('click', () => switchView(tab.dataset.view)));
  $('#saveMemoBtn').addEventListener('click', saveMemo);
  $('#deleteWordBtn').addEventListener('click', deleteWord);
  $('#closeModalBtn').addEventListener('click', closeModal);
  $('#cancelMemoBtn').addEventListener('click', closeModal);
  $('#detailModal').addEventListener('click', event => {
    if (event.target.hasAttribute('data-close-modal')) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('#detailModal').classList.contains('hidden')) closeModal();
  });
  $('#examWordList').addEventListener('change', updateSelectedCount);
  $('#selectAllBtn').addEventListener('click', () => {
    $$('[data-exam-word]').forEach(input => input.checked = true);
    updateSelectedCount();
  });
  $('#clearAllBtn').addEventListener('click', () => {
    $$('[data-exam-word]').forEach(input => input.checked = false);
    updateSelectedCount();
  });
  $('#startExamBtn').addEventListener('click', () => startExam(selectedIds()));
  $('#optionsList').addEventListener('click', event => {
    const button = event.target.closest('[data-option-index]');
    if (button) chooseOption(Number(button.dataset.optionIndex));
  });
  $('#checkAnswerBtn').addEventListener('click', checkAnswer);
  $('#nextQuestionBtn').addEventListener('click', nextQuestion);
  $('#retryExamBtn').addEventListener('click', retryExam);
  $('#exitExamBtn').addEventListener('click', () => switchView('examSetupView'));
  $('#backToWordsBtn').addEventListener('click', () => switchView('wordsView'));

  renderWords();
  renderExamWords();
})();