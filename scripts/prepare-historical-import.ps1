param(
  [string]$CategoryFile = "temp/categories_rows.csv",
  [string]$ExpenseFile = "temp/Copy of KHW Expenses Log - Log.csv",
  [string]$OutputFile = "temp/khw_transactions_supabase_import.csv",
  [string]$AuditFile = "temp/khw_transactions_mapping_audit.csv"
)

$ErrorActionPreference = "Stop"
$culture = [Globalization.CultureInfo]::GetCultureInfo("en-US")
$invariant = [Globalization.CultureInfo]::InvariantCulture

$categories = @(Import-Csv -LiteralPath $CategoryFile)
$sourceRows = @(Import-Csv -LiteralPath $ExpenseFile)
$validRows = @($sourceRows | Where-Object {
  -not [string]::IsNullOrWhiteSpace($_.'Updated on')
})

$userIds = @($categories.user_id | Sort-Object -Unique)
if ($userIds.Count -ne 1) {
  throw "Expected exactly one category user_id, found $($userIds.Count)."
}
$userId = $userIds[0]

$categoriesByName = @{}
foreach ($category in $categories) {
  if ($category.type -eq "expense" -and $category.is_active -eq "true") {
    $categoriesByName[$category.name] = $category
  }
}

$requiredCategoryNames = @(
  "Cosmetics",
  "Fixed bills",
  "Food Others",
  "Food: Family",
  "Food: Personal",
  "Gifts",
  "Groceries/Necessities",
  "Health/Medical/Dental",
  "Home living/furniture",
  "Idol expenses",
  "Investment",
  "Lifestyle/Entertainment",
  "Shopping",
  "Skin/hair care",
  "Transportation",
  "Travel"
)

$missingCategories = @($requiredCategoryNames | Where-Object {
  -not $categoriesByName.ContainsKey($_)
})
if ($missingCategories.Count -gt 0) {
  throw "Missing active expense categories: $($missingCategories -join ', ')"
}

function Resolve-CategoryName {
  param($Row)

  switch ($Row.Type.Trim()) {
    "Apparels/Shoes/Bags/Accessories" { return "Shopping" }
    "Cosmetics" { return "Cosmetics" }
    "Day 6/Idol expenses" { return "Idol expenses" }
    "Groceries/Essentials/Daily necessities" { return "Groceries/Necessities" }
    "Hair care/Hair accessories" { return "Skin/hair care" }
    "Health/Medical/Dental" { return "Health/Medical/Dental" }
    "Home living/Furniture" { return "Home living/furniture" }
    "Lifestyle/Entertainment/Subscription : personal" { return "Lifestyle/Entertainment" }
    "Meal : family" { return "Food: Family" }
    "Meal : personal" { return "Food: Personal" }
    "Skincare" { return "Skin/hair care" }
    "Toll/Parking/Saman/Grab/MRT" { return "Transportation" }
    "Travel expenses" { return "Travel" }
    "Fixed : Loan, Parents, Savings" {
      switch ($Row.Description.Trim().ToLowerInvariant()) {
        "gold" { return "Investment" }
        "semicon" { return "Investment" }
        "parents" { return "Gifts" }
        "maintenance" { return "Fixed bills" }
        "mainyenamce" { return "Fixed bills" }
        "house insurance" { return "Fixed bills" }
        "maybank sst" { return "Fixed bills" }
        default { throw "Unmapped fixed expense description: $($Row.Description)" }
      }
    }
    "Treat special meal/Gift for others" {
      $foodDescriptions = @(
        "yakiniku",
        "food",
        "cake",
        "ice cream",
        "bday meal",
        "gongcha",
        "matcha",
        "chapanda",
        "food dave deli"
      )
      if ($foodDescriptions -contains $Row.Description.Trim().ToLowerInvariant()) {
        return "Food Others"
      }
      return "Gifts"
    }
    default { throw "Unmapped source type: $($Row.Type)" }
  }
}

$importRows = @()
$auditRows = @()

for ($index = 0; $index -lt $validRows.Count; $index += 1) {
  $row = $validRows[$index]
  $amount = 0D
  if (-not [decimal]::TryParse(
    $row.'Spent (RM)',
    [Globalization.NumberStyles]::Number,
    $invariant,
    [ref]$amount
  ) -or $amount -le 0) {
    throw "Invalid amount on source row $($index + 2): $($row.'Spent (RM)')"
  }

  try {
    $date = [datetime]::Parse($row.'Updated on', $culture)
  } catch {
    throw "Invalid date on source row $($index + 2): $($row.'Updated on')"
  }

  $categoryName = Resolve-CategoryName -Row $row
  $category = $categoriesByName[$categoryName]

  $importRows += [PSCustomObject][ordered]@{
    user_id = $userId
    transaction_date = $date.ToString("yyyy-MM-dd")
    transaction_type = "expense"
    category_id = $category.id
    amount = $amount.ToString("0.00", $invariant)
    description = $row.Description.Trim()
  }

  $auditRows += [PSCustomObject][ordered]@{
    source_row = $index + 2
    source_type = $row.Type.Trim()
    description = $row.Description.Trim()
    original_timestamp = $row.'Updated on'
    transaction_date = $date.ToString("yyyy-MM-dd")
    amount = $amount.ToString("0.00", $invariant)
    target_category = $categoryName
    category_id = $category.id
  }
}

$importRows | Export-Csv -LiteralPath $OutputFile -NoTypeInformation -Encoding utf8
$auditRows | Export-Csv -LiteralPath $AuditFile -NoTypeInformation -Encoding utf8

$sourceTotal = ($validRows | ForEach-Object {
  [decimal]::Parse($_.'Spent (RM)', $invariant)
} | Measure-Object -Sum).Sum
$outputTotal = ($importRows | ForEach-Object {
  [decimal]::Parse($_.amount, $invariant)
} | Measure-Object -Sum).Sum

if ($importRows.Count -ne $validRows.Count) {
  throw "Row-count mismatch: source=$($validRows.Count), output=$($importRows.Count)."
}
if ($sourceTotal -ne $outputTotal) {
  throw "Amount mismatch: source=$sourceTotal, output=$outputTotal."
}

Write-Output "Prepared $($importRows.Count) rows."
Write-Output "Total amount: RM$($outputTotal.ToString('0.00', $invariant))"
Write-Output "Import file: $OutputFile"
Write-Output "Audit file: $AuditFile"
