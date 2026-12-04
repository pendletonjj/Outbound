// In-app replacements for the browser's confirm() and prompt() pop-ups
const ask = (() => {
  let dialog, text, input, okButton, cancelButton;

  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    text = document.createElement('p');
    input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 60;
    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.textContent = 'Cancel';
    okButton = document.createElement('button');
    okButton.type = 'submit';
    actions.append(cancelButton, okButton);
    form.append(text, input, actions);
    dialog.append(form);
    document.body.append(dialog);
  }

  // Shows the box and resolves with what the person chose
  function show(message, okLabel, withInput, value) {
    if (!dialog) build();
    text.textContent = message;
    input.hidden = !withInput;
    input.value = value || '';
    okButton.textContent = okLabel;
    okButton.className = withInput ? '' : 'danger';

    return new Promise((resolve) => {
      const finish = (result) => {
        dialog.removeEventListener('close', onClose);
        cancelButton.onclick = null;
        if (dialog.open) dialog.close();
        resolve(result);
      };
      const onClose = () => finish(null); // Esc key
      dialog.addEventListener('close', onClose);
      cancelButton.onclick = () => finish(null);
      dialog.querySelector('form').onsubmit = (event) => {
        event.preventDefault();
        finish(withInput ? input.value.trim() : true);
      };
      dialog.showModal();
      if (withInput) { input.focus(); input.select(); }
    });
  }

  return {
    // true if they confirm, false if they cancel
    confirm: async (message, okLabel = 'Delete') => (await show(message, okLabel, false)) === true,
    // the text they typed, or null if they cancel
    prompt: (message, value = '', okLabel = 'Save') => show(message, okLabel, true, value)
  };
})();
