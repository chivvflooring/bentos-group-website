// Planning calculator on the price guide pages: size x published low and high price.
document.querySelectorAll('.price-calc').forEach(form => {
  const size = form.querySelector('input'), type = form.querySelector('select'), out = form.querySelector('.calc-result');
  const money = value => '$' + Math.round(value).toLocaleString('en-US');
  function update() {
    const amount = Number(size.value), option = type.selectedOptions[0];
    out.textContent = amount > 0 && amount <= 20000
      ? money(amount * option.dataset.low) + ' to ' + money(amount * option.dataset.high)
      : 'Enter a size between 1 and 20,000.';
  }
  form.addEventListener('submit', event => event.preventDefault());
  size.addEventListener('input', update);
  type.addEventListener('change', update);
  update();
});
