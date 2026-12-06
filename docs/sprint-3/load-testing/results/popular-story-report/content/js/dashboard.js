/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 100.0, "KoPercent": 0.0};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [1.0, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [1.0, 500, 1500, "Download Draft"], "isController": false}, {"data": [1.0, 500, 1500, "Upload Draft"], "isController": false}, {"data": [1.0, 500, 1500, "Get Story Details"], "isController": false}, {"data": [1.0, 500, 1500, "Read Chapter"], "isController": false}, {"data": [1.0, 500, 1500, "Get Comments"], "isController": false}, {"data": [1.0, 500, 1500, "List Own Stories"], "isController": false}, {"data": [1.0, 500, 1500, "List Chapters"], "isController": false}, {"data": [1.0, 500, 1500, "Browse Published Stories"], "isController": false}, {"data": [1.0, 500, 1500, "Update Story Details"], "isController": false}, {"data": [1.0, 500, 1500, "Save Chapter Script"], "isController": false}, {"data": [1.0, 500, 1500, "Writer Login"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 11695, 0, 0.0, 4.1563061137238, 2, 263, 4.0, 5.0, 5.0, 13.0, 31.62152589071579, 178.55135753971956, 9.868672315009341], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["Download Draft", 70, 0, 0.0, 7.157142857142857, 5, 12, 7.0, 9.0, 9.0, 12.0, 0.19038604851036514, 0.6481306299874345, 0.07548509345235181], "isController": false}, {"data": ["Upload Draft", 67, 0, 0.0, 14.999999999999998, 11, 62, 13.0, 17.0, 18.799999999999983, 62.0, 0.18441145222642424, 0.2951663771475677, 0.5867578471201538], "isController": false}, {"data": ["Get Story Details", 2368, 0, 0.0, 3.2715371621621596, 2, 148, 3.0, 4.0, 4.0, 5.309999999999945, 6.4048469111760244, 10.50169723033647, 1.1383614627285512], "isController": false}, {"data": ["Read Chapter", 2187, 0, 0.0, 4.098308184727932, 2, 34, 4.0, 5.0, 5.0, 6.119999999999891, 6.008093206486652, 51.12159776183418, 1.2614648822213186], "isController": false}, {"data": ["Get Comments", 2169, 0, 0.0, 3.952051636698938, 2, 12, 4.0, 5.0, 5.0, 6.0, 6.254469537936284, 11.64065698963644, 1.2582233640770262], "isController": false}, {"data": ["List Own Stories", 70, 0, 0.0, 5.085714285714286, 4, 14, 5.0, 6.0, 7.0, 14.0, 0.19267769700606385, 0.33078846810220724, 0.07959244710309082], "isController": false}, {"data": ["List Chapters", 2239, 0, 0.0, 3.662349263063867, 2, 28, 4.0, 4.0, 5.0, 6.0, 6.076824743723011, 9.049958724782805, 1.1275358411204808], "isController": false}, {"data": ["Browse Published Stories", 2388, 0, 0.0, 4.43048576214404, 3, 187, 4.0, 5.0, 5.0, 8.0, 6.472000737179314, 94.94374518936294, 1.200859511781318], "isController": false}, {"data": ["Update Story Details", 66, 0, 0.0, 7.439393939393939, 5, 11, 7.0, 9.0, 10.0, 11.0, 0.1854813099476999, 0.3005014582062833, 0.09654447090051176], "isController": false}, {"data": ["Save Chapter Script", 66, 0, 0.0, 17.999999999999996, 12, 176, 16.0, 19.0, 19.65, 176.0, 0.1855339723947938, 1.578125878475248, 3.287067702330419], "isController": false}, {"data": ["Writer Login", 5, 0, 0.0, 201.0, 183, 263, 184.0, 263.0, 263.0, 263.0, 0.6442468754026544, 0.9563039556758149, 0.18308187572477774], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": []}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 11695, 0, "", "", "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
