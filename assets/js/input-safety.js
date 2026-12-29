(function () {
  const textSelector = 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="search"], input[type="url"], textarea';
  const phonePattern = /^\+?[0-9\s().-]+$/;
  const digitsPattern = /[0-9]/g;

  function sanitizeField(field, trim) {
    const isTextarea = field.tagName === "TEXTAREA";
    const controlCharacters = isTextarea
      ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g
      : /[\u0000-\u001F\u007F-\u009F]/g;
    let value = field.value.replace(controlCharacters, "");
    if (trim) {
      value = value.trim();
    }
    if (field.value !== value) {
      field.value = value;
    }
  }

  document.addEventListener("input", function (event) {
    const field = event.target;
    if (field.matches && field.matches(textSelector)) {
      sanitizeField(field, false);
      field.setCustomValidity("");
    }
  }, true);

  document.addEventListener("submit", function (event) {
    const form = event.target;
    const fields = form.querySelectorAll(textSelector);
    let invalidField = null;

    fields.forEach(function (field) {
      sanitizeField(field, true);
      field.setCustomValidity("");

      if (field.required && !field.value) {
        field.setCustomValidity("Please complete this field.");
      } else if (field.type === "tel" && field.value) {
        const digitCount = (field.value.match(digitsPattern) || []).length;
        if (!phonePattern.test(field.value) || digitCount < 7 || digitCount > 15) {
          field.setCustomValidity("Enter a valid phone number using 7 to 15 digits.");
        }
      }

      if (!invalidField && !field.checkValidity()) {
        invalidField = field;
      }
    });

    if (invalidField) {
      event.preventDefault();
      event.stopImmediatePropagation();
      invalidField.reportValidity();
      invalidField.focus();
    }
  }, true);
}());
